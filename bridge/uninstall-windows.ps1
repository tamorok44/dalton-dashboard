$ErrorActionPreference = "Stop"

$targetDir = Join-Path $env:LOCALAPPDATA "DaltonDashboardBridge"
$target = Join-Path $targetDir "DaltonDashboardBridge.exe"
$startup = [Environment]::GetFolderPath("Startup")
$startupLink = Join-Path $startup "Dalton Dashboard Bridge.lnk"
$programs = [Environment]::GetFolderPath("Programs")
$uninstallLink = Join-Path $programs "Dalton Dashboard Bridge deinstallieren.lnk"
$enrollLink = Join-Path $programs "Dalton Dashboard Einrichtungscode erstellen.lnk"

Write-Host "Dalton Dashboard Bridge deinstallieren"
Write-Host ""

function Assert-LocalBridgePath([string]$Path, [bool]$Directory) {
  try { $item = Get-Item -LiteralPath $Path -Force -ErrorAction Stop }
  catch [System.Management.Automation.ItemNotFoundException] { return }
  if (($item.Attributes -band [IO.FileAttributes]::ReparsePoint) -or $item.PSIsContainer -ne $Directory) {
    throw "Der Bridge-Ordner und seine Dateien müssen reguläre lokale Pfade sein."
  }
}

$lock = "$targetDir.mutation.lock"
$owner = [Guid]::NewGuid().ToString("N")
$marker = Join-Path $lock "owner"
New-Item -ItemType Directory -Path $lock -ErrorAction Stop | Out-Null
try {
  Set-Content -LiteralPath $marker -Value $owner -Encoding Ascii
  Assert-LocalBridgePath $targetDir $true
  $watchdog = Join-Path $targetDir "watch-windows.ps1"
  foreach ($file in @($target, $watchdog, (Join-Path $targetDir 'config.json'),
      (Join-Path $targetDir 'pending-enrollment.json'))) {
    Assert-LocalBridgePath $file $false
  }
  if (Test-Path -LiteralPath $target) {
    Write-Host "Gerätezugang wird widerrufen ..."
    try {
      $env:DALTON_BRIDGE_INSTALL_LOCK = $owner
      $revoke = Start-Process -FilePath $target -WorkingDirectory $targetDir -ArgumentList '--revoke-device' -WindowStyle Hidden -Wait -PassThru
      if ($revoke.ExitCode -ne 0) { throw "Deinstallation abgebrochen: Der Gerätezugang konnte nicht sicher widerrufen werden." }
    } finally {
      Remove-Item Env:DALTON_BRIDGE_INSTALL_LOCK -ErrorAction SilentlyContinue
    }
  } elseif ((Test-Path -LiteralPath (Join-Path $targetDir "config.json")) -or
            (Test-Path -LiteralPath (Join-Path $targetDir "pending-enrollment.json"))) {
    throw "Bridge-Datei fehlt. Die Kopplung bleibt bis zum bestätigten Widerruf erhalten."
  }

  if (Test-Path -LiteralPath $watchdog) { & $watchdog -TargetDir $targetDir -Mode Unregister }
  foreach ($link in @($startupLink, $uninstallLink, $enrollLink)) {
    if (Test-Path -LiteralPath $link) { Remove-Item -LiteralPath $link -Force }
  }
  Get-Process "DaltonDashboardBridge" -ErrorAction SilentlyContinue |
    Where-Object { $_.Path -eq $target } |
    ForEach-Object { Stop-Process -InputObject $_ -Force; Wait-Process -InputObject $_ -Timeout 10 }
  if (Test-Path -LiteralPath $targetDir) {
    Remove-Item -LiteralPath $targetDir -Recurse -Force
  }
} finally {
  if (Test-Path -LiteralPath $marker) { Remove-Item -LiteralPath $marker -Force }
  Remove-Item -LiteralPath $lock
}

Write-Host ""
Write-Host "Dalton Dashboard Bridge wurde vollständig entfernt."
Write-Host "Das WoW-AddOn selbst wurde nicht verändert."
Read-Host "Enter zum Schließen"
