param(
  [string]$Code
)

$ErrorActionPreference = "Stop"
$source = Join-Path $PSScriptRoot "DaltonDashboardBridge.exe"
if (-not (Test-Path $source)) { throw "DaltonDashboardBridge.exe fehlt im Installationspaket." }

if ([string]::IsNullOrWhiteSpace($Code)) {
  $Code = Read-Host "Einrichtungscode (leer lassen für Wiederaufnahme oder Update)"
}
if (![string]::IsNullOrWhiteSpace($Code) -and $Code -cnotmatch '\Adalton-[A-Za-z0-9_-]{32}\z') {
  throw "Ungültiger Einrichtungscode."
}

$targetDir = Join-Path $env:LOCALAPPDATA "DaltonDashboardBridge"
$target = Join-Path $targetDir "DaltonDashboardBridge.exe"
$uninstallSource = Join-Path $PSScriptRoot "uninstall-windows.ps1"
$uninstallTarget = Join-Path $targetDir "uninstall-windows.ps1"
$enrollHelperSource = Join-Path $PSScriptRoot "create-enroll-windows.ps1"
$enrollHelperTarget = Join-Path $targetDir "create-enroll-windows.ps1"
$lock = "$targetDir.mutation.lock"
$owner = [Guid]::NewGuid().ToString("N")
$marker = Join-Path $lock "owner"
$staged = Join-Path $targetDir (".bridge-install-" + $owner + ".exe")
$previous = Join-Path $targetDir (".bridge-previous-" + $owner + ".exe")
$configFile = Join-Path $targetDir "config.json"
$journal = Join-Path $targetDir "pending-enrollment.json"
$preservePrevious = $false
$watchdogSource = Join-Path $PSScriptRoot "watch-windows.ps1"
$watchdogTarget = Join-Path $targetDir "watch-windows.ps1"
$protectState = Join-Path $PSScriptRoot "protect-windows-state.ps1"
function Get-ConfigDigest {
  if (Test-Path -LiteralPath $configFile) { (Get-FileHash -LiteralPath $configFile -Algorithm SHA256).Hash }
}
New-Item -ItemType Directory -Path $lock -ErrorAction Stop | Out-Null
try {
  & $protectState -Path $lock -Directory
  Set-Content -LiteralPath $marker -Value $owner -Encoding Ascii
  if (-not (Test-Path -LiteralPath $targetDir)) {
    New-Item -ItemType Directory -Path $targetDir | Out-Null
  }
  & $protectState -Path $targetDir -Directory
  foreach ($path in @($configFile, $journal)) {
    if (Test-Path -LiteralPath $path) { & $protectState -Path $path }
  }
  Copy-Item -LiteralPath $source -Destination $staged
  Get-Process "DaltonDashboardBridge" -ErrorAction SilentlyContinue |
    Where-Object { $_.Path -eq $target } |
    ForEach-Object { Stop-Process -InputObject $_ -Force; Wait-Process -InputObject $_ -Timeout 10 }
  $configDigest = Get-ConfigDigest
  if (Test-Path -LiteralPath $target) {
    if (Test-Path -LiteralPath $journal) {
      [IO.File]::Replace($staged, $target, [NullString]::Value)
    } else {
      $preservePrevious = $true
      [IO.File]::Replace($staged, $target, $previous)
      $preservePrevious = $false
    }
  } else {
    [IO.File]::Move($staged, $target)
  }
  if (Test-Path $uninstallSource) { Copy-Item $uninstallSource $uninstallTarget -Force }
  if (Test-Path $enrollHelperSource) { Copy-Item $enrollHelperSource $enrollHelperTarget -Force }
  try {
    $env:DALTON_BRIDGE_INSTALL_LOCK = $owner
    $env:DALTON_BRIDGE_KEEP_ENROLLMENT = "1"
    $setupArgs = if ([string]::IsNullOrWhiteSpace($Code)) { '--resume-enrollment' } else { '--enroll', $Code }
    # The Bridge is a Windows GUI executable. Explicitly wait before releasing its lock.
    $setup = Start-Process -FilePath $target -WorkingDirectory $targetDir -ArgumentList $setupArgs -WindowStyle Hidden -Wait -PassThru
    if ($setup.ExitCode -ne 0) { throw "Die Bridge konnte nicht gekoppelt werden." }
  } catch {
    $preservePrevious = $true
    if ((Test-Path -LiteralPath $previous) -and -not (Test-Path -LiteralPath $journal) -and
        (Get-ConfigDigest) -eq $configDigest) {
      [IO.File]::Replace($previous, $target, [NullString]::Value)
      if ($configDigest) { Start-Process -FilePath $target -ArgumentList "--watch" -WindowStyle Hidden }
    }
    $preservePrevious = $false
    throw
  } finally {
    Remove-Item Env:DALTON_BRIDGE_KEEP_ENROLLMENT -ErrorAction SilentlyContinue
    Remove-Item Env:DALTON_BRIDGE_INSTALL_LOCK -ErrorAction SilentlyContinue
  }
  # Register before completing the journal; the task is fenced by this
  # installation lock and skips unconfirmed enrollment.
  Copy-Item -LiteralPath $watchdogSource -Destination $watchdogTarget -Force
  & $watchdogTarget -TargetDir $targetDir -Mode Register
  $startup = [Environment]::GetFolderPath("Startup")
  $linkPath = Join-Path $startup "Dalton Dashboard Bridge.lnk"
  if (Test-Path -LiteralPath $linkPath) { Remove-Item -LiteralPath $linkPath -Force }
  $shell = New-Object -ComObject WScript.Shell

  $programs = [Environment]::GetFolderPath("Programs")
  if (Test-Path $uninstallTarget) {
    $uninstallLinkPath = Join-Path $programs "Dalton Dashboard Bridge deinstallieren.lnk"
    $uninstallLink = $shell.CreateShortcut($uninstallLinkPath)
    $uninstallLink.TargetPath = "powershell.exe"
    $uninstallLink.Arguments = '-NoProfile -ExecutionPolicy Bypass -File "' + $uninstallTarget + '"'
    $uninstallLink.WorkingDirectory = $targetDir
    $uninstallLink.WindowStyle = 1
    $uninstallLink.Description = "Dalton Dashboard Bridge vollständig deinstallieren"
    $uninstallLink.Save()
  }

  $enrollLinkPath = Join-Path $programs "Dalton Dashboard Einrichtungscode erstellen.lnk"
  if ((Test-Path $enrollHelperTarget) -and (Test-Path $configFile)) {
    $config = Get-Content $configFile -Raw | ConvertFrom-Json
    if ($config.characterSlug -eq "cole-dalton") {
      $enrollLink = $shell.CreateShortcut($enrollLinkPath)
      $enrollLink.TargetPath = "powershell.exe"
      $enrollLink.Arguments = '-NoProfile -ExecutionPolicy Bypass -File "' + $enrollHelperTarget + '"'
      $enrollLink.WorkingDirectory = $targetDir
      $enrollLink.WindowStyle = 1
      $enrollLink.Description = "Einmaligen Dalton-Bridge-Einrichtungscode erstellen"
      $enrollLink.Save()
    } else {
      Remove-Item $enrollLinkPath -Force -ErrorAction SilentlyContinue
    }
  }

  $startupNonce = [Guid]::NewGuid().ToString("N")
  $startupReceipt = Join-Path $targetDir (".startup-" + $startupNonce)
  $watcher = $null
  try {
    $env:DALTON_BRIDGE_STARTUP_NONCE = $startupNonce
    try {
      $watcher = Start-Process -FilePath $target -ArgumentList "--watch" -WindowStyle Hidden -PassThru
    } finally {
      Remove-Item Env:DALTON_BRIDGE_STARTUP_NONCE -ErrorAction SilentlyContinue
    }
    $wait = [Diagnostics.Stopwatch]::StartNew()
    do {
      if ($watcher.HasExited) { throw "Die Bridge hat den Start vorzeitig beendet." }
      if ((Test-Path -LiteralPath $startupReceipt) -and ((Get-Content -LiteralPath $startupReceipt -Raw) -eq "ready`n")) { break }
      if ($wait.Elapsed.TotalSeconds -ge 10) { throw "Die Bridge hat ihren Start nicht bestätigt." }
      Start-Sleep -Milliseconds 100
    } while ($true)
    $env:DALTON_BRIDGE_INSTALL_LOCK = $owner
    $finish = Start-Process -FilePath $target -WorkingDirectory $targetDir -ArgumentList '--finish-install' -WindowStyle Hidden -Wait -PassThru
    if ($finish.ExitCode -ne 0) { throw "Die Bridge-Installation konnte nicht bestätigt werden." }
  } catch {
    if ($watcher -and -not $watcher.HasExited) { Stop-Process -InputObject $watcher -Force -ErrorAction SilentlyContinue }
    throw
  } finally {
    Remove-Item Env:DALTON_BRIDGE_INSTALL_LOCK -ErrorAction SilentlyContinue
    Remove-Item -LiteralPath $startupReceipt -Force -ErrorAction SilentlyContinue
  }

  Write-Host ""
  Write-Host "Dalton Dashboard Bridge ist eingerichtet."
  Write-Host "Sie startet künftig automatisch und läuft ohne sichtbares Fenster."
  Write-Host "Dieses Installationsfenster kann geschlossen werden."
  Write-Host "Deinstallation: Windows-Startmenü -> Dalton Dashboard Bridge deinstallieren"
  if (Test-Path $enrollLinkPath) { Write-Host "Peer-Einrichtung: Windows-Startmenü -> Dalton Dashboard Einrichtungscode erstellen" }
} finally {
  if (Test-Path -LiteralPath $staged) { Remove-Item -LiteralPath $staged -Force }
  if (!$preservePrevious -and (Test-Path -LiteralPath $previous)) { Remove-Item -LiteralPath $previous -Force }
  if (Test-Path -LiteralPath $marker) { Remove-Item -LiteralPath $marker -Force }
  Remove-Item -LiteralPath $lock
}
