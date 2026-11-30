param([Parameter(Mandatory=$true)][string]$FixtureExe)

$ErrorActionPreference = 'Stop'
$bridge = Join-Path (Split-Path -Parent (Split-Path -Parent $PSScriptRoot)) 'bridge'
$root = Join-Path $env:RUNNER_TEMP ('dalton-gui-proof-' + [guid]::NewGuid().ToString('N'))
$originalLocalAppData = $env:LOCALAPPDATA
$code = 'dalton-' + ('A' * 32)

function Read-Host([string]$Prompt) {
  if ($Prompt -eq 'Auswahl') { return '1' }
  return ''
}
function Set-Clipboard([string]$Value) { $env:DALTON_WINDOWS_FIXTURE_CLIPBOARD = $Value }
function New-Object([string]$TypeName, [string]$ComObject) {
  if ($ComObject) { throw 'The installer tried to create a shortcut without a confirmed command.' }
  Microsoft.PowerShell.Utility\New-Object -TypeName $TypeName
}

function Expect-Failure([scriptblock]$Operation, [string]$Pattern) {
  try { & $Operation } catch {
    if ($_.Exception.Message -match $Pattern) { return }
    throw
  }
  throw 'Expected the command to reject the unconfirmed result.'
}

function Read-Receipt {
  if (-not (Test-Path -LiteralPath $env:DALTON_WINDOWS_FIXTURE_RECEIPT)) {
    throw 'The wrapper returned before the delayed GUI process completed.'
  }
  $receipt = Get-Content -LiteralPath $env:DALTON_WINDOWS_FIXTURE_RECEIPT -Raw | ConvertFrom-Json
  Remove-Item -LiteralPath $env:DALTON_WINDOWS_FIXTURE_RECEIPT
  return $receipt
}

try {
  $startup = [Environment]::GetFolderPath('Startup')
  $programs = [Environment]::GetFolderPath('Programs')
  foreach ($existing in @((Join-Path $startup 'Dalton Dashboard Bridge.lnk'),
      (Join-Path $programs 'Dalton Dashboard Bridge deinstallieren.lnk'),
      (Join-Path $programs 'Dalton Dashboard Einrichtungscode erstellen.lnk'))) {
    if (Test-Path -LiteralPath $existing) { throw 'A clean Windows test user is required.' }
  }
  $env:LOCALAPPDATA = Join-Path $root 'local app data'
  $env:DALTON_WINDOWS_FIXTURE_RECEIPT = Join-Path $root 'receipt.json'
  Remove-Item Env:DALTON_WINDOWS_FIXTURE_CLIPBOARD -ErrorAction SilentlyContinue
  $package = Join-Path $root 'fixture package'
  $target = Join-Path $env:LOCALAPPDATA 'DaltonDashboardBridge'
  New-Item -ItemType Directory -Path $package, $target -Force | Out-Null
  foreach ($name in @('install-windows.ps1', 'uninstall-windows.ps1', 'create-enroll-windows.ps1', 'protect-windows-state.ps1')) {
    Copy-Item -LiteralPath (Join-Path $bridge $name) -Destination $package
  }
  $install = Join-Path $package 'install-windows.ps1'
  $uninstall = Join-Path $package 'uninstall-windows.ps1'
  $issue = Join-Path $package 'create-enroll-windows.ps1'
  $config = Join-Path $target 'config.json'
  Set-Content -LiteralPath $config -Value '{"characterSlug":"cole-dalton"}' -Encoding Ascii
  Copy-Item -LiteralPath $FixtureExe -Destination (Join-Path $package 'DaltonDashboardBridge.exe')

  Expect-Failure { & $install -Code ($code + ' --endpoint https://unexpected.invalid/') } 'Einrichtungscode\.'
  if (Test-Path -LiteralPath $env:DALTON_WINDOWS_FIXTURE_RECEIPT) { throw 'Invalid arguments started a GUI command.' }

  Expect-Failure { & $install -Code $code } 'konnte nicht gekoppelt werden'
  $enroll = Read-Receipt
  if (($enroll.args -join ' ') -cne ('--enroll ' + $code) -or !$enroll.ownedLock -or !$enroll.retained) {
    throw 'Enrollment arguments, shared lock, or journal ownership was lost.'
  }

  Expect-Failure { & $install } 'konnte nicht gekoppelt werden'
  $resume = Read-Receipt
  if (($resume.args -join ' ') -cne '--resume-enrollment' -or !$resume.ownedLock -or !$resume.retained) {
    throw 'Resume did not hold the shared lock until the process exited.'
  }

  $journal = Join-Path $target 'pending-enrollment.json'
  Set-Content -LiteralPath $journal -Value '{"fixture":"pending"}' -Encoding Ascii
  Expect-Failure { & $install } 'konnte nicht gekoppelt werden'
  $resumeWithJournal = Read-Receipt
  if (($resumeWithJournal.args -join ' ') -cne '--resume-enrollment' -or !$resumeWithJournal.ownedLock -or
      (Get-Content -LiteralPath $journal -Raw).Trim() -cne '{"fixture":"pending"}') {
    throw 'Replacing the binary with a pending journal lost the installation state.'
  }

  Expect-Failure { & $uninstall } 'konnte nicht sicher widerrufen werden'
  $revoke = Read-Receipt
  if (($revoke.args -join ' ') -cne '--revoke-device' -or !$revoke.ownedLock -or !(Test-Path -LiteralPath $config)) {
    throw 'Failed revoke was not fenced or removed the installed configuration.'
  }

  $tokens = $null
  $errors = $null
  $ast = [System.Management.Automation.Language.Parser]::ParseFile($install, [ref]$tokens, [ref]$errors)
  $finalizer = $ast.Find({ param($node)
    $node -is [System.Management.Automation.Language.CommandAst] -and $node.GetCommandName() -eq 'Start-Process' -and
      $node.Extent.Text -match '--finish-install'
  }, $true)
  if ($errors.Count -or !$finalizer -or $finalizer.Extent.Text -notmatch '-Wait\b' -or $finalizer.Extent.Text -notmatch '-PassThru\b') {
    throw 'The finalizer lacks the synchronous native process boundary.'
  }

  & $issue
  $issued = Read-Receipt
  if (($issued.args -join ' ') -cne '--create-enroll chucky-dalton' -or $env:DALTON_WINDOWS_FIXTURE_CLIPBOARD -cne $code) {
    throw 'The hub helper lost the exact argument or missed valid GUI stdout.'
  }
  Remove-Item Env:DALTON_WINDOWS_FIXTURE_CLIPBOARD -ErrorAction SilentlyContinue
  $env:DALTON_WINDOWS_FIXTURE_DUPLICATE = '1'
  Expect-Failure { & $issue } 'kein eindeutiger Einrichtungscode'
  $null = Read-Receipt
  if ($null -ne $env:DALTON_WINDOWS_FIXTURE_CLIPBOARD) { throw 'Ambiguous output was sent to the clipboard.' }

  $retained = "$target.retained"
  Move-Item -LiteralPath $target -Destination $retained
  try {
    New-Item -ItemType Junction -Path $target -Target $retained | Out-Null
    try {
      Expect-Failure { & $uninstall } 'reguläre lokale Pfade'
      if (!(Test-Path -LiteralPath (Join-Path $retained 'config.json')) -or
          (Test-Path -LiteralPath $env:DALTON_WINDOWS_FIXTURE_RECEIPT)) {
        throw 'Uninstallation traversed a nonregular installation directory.'
      }
    } finally { [IO.Directory]::Delete($target) }
  } finally {
    Move-Item -LiteralPath $retained -Destination $target
  }

  Write-Host 'Windows GUI: synchronous enroll, resume and deny-revoke, fenced ownership, exact arguments and unambiguous hub output: OK'
} finally {
  $env:LOCALAPPDATA = $originalLocalAppData
  Remove-Item Env:DALTON_WINDOWS_FIXTURE_RECEIPT -ErrorAction SilentlyContinue
  Remove-Item Env:DALTON_WINDOWS_FIXTURE_DUPLICATE -ErrorAction SilentlyContinue
  Remove-Item Env:DALTON_WINDOWS_FIXTURE_CLIPBOARD -ErrorAction SilentlyContinue
  Remove-Item -LiteralPath $root -Recurse -Force -ErrorAction SilentlyContinue
}
