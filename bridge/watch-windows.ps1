# User-scoped recovery task. Never starts a second Watch or crosses a
# pending configuration/installation boundary.
param(
  [Parameter(Mandatory=$true)][string]$TargetDir,
  [ValidateSet('Watch','Register','Unregister')][string]$Mode = 'Watch'
)
$ErrorActionPreference = 'Stop'
$TargetDir = [IO.Path]::GetFullPath($TargetDir)
$target = Join-Path $TargetDir 'DaltonDashboardBridge.exe'
$lock = "$TargetDir.mutation.lock"
$identity = [Security.Principal.WindowsIdentity]::GetCurrent()
$sha = [Security.Cryptography.SHA256]::Create()
try {
  $digest = [BitConverter]::ToString($sha.ComputeHash([Text.Encoding]::UTF8.GetBytes($TargetDir.ToUpperInvariant()))).Replace('-','').Substring(0,16)
} finally { $sha.Dispose() }
$taskName = 'DaltonDashboardBridge-' + $identity.User.Value + '-' + $digest

if ($Mode -eq 'Register') {
  $powershell = Join-Path $env:SystemRoot 'System32\WindowsPowerShell\v1.0\powershell.exe'
  $argument = '-NoProfile -NonInteractive -WindowStyle Hidden -ExecutionPolicy Bypass -File "' + $PSCommandPath + '" -TargetDir "' + $TargetDir + '"'
  $action = New-ScheduledTaskAction -Execute $powershell -Argument $argument -WorkingDirectory $TargetDir
  $principal = New-ScheduledTaskPrincipal -UserId $identity.Name -LogonType Interactive -RunLevel Limited
  $logon = New-ScheduledTaskTrigger -AtLogOn -User $identity.Name
  # The bounded repetition horizon avoids a permanently resident supervisor.
  $periodic = New-ScheduledTaskTrigger -Once -At (Get-Date).AddMinutes(1) -RepetitionInterval (New-TimeSpan -Minutes 1) -RepetitionDuration (New-TimeSpan -Days 3650)
  $settings = New-ScheduledTaskSettingsSet -MultipleInstances IgnoreNew -ExecutionTimeLimit (New-TimeSpan -Minutes 1) -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries -StartWhenAvailable
  Register-ScheduledTask -TaskName $taskName -Action $action -Trigger @($logon,$periodic) -Principal $principal -Settings $settings -Force | Out-Null
  $registered = Get-ScheduledTask -TaskName $taskName
  if ($registered.State -eq 'Disabled' -or $registered.Actions.Count -ne 1 -or $registered.Actions[0].Arguments -cne $argument) {
    throw 'Bridge-Wiederanlauf konnte nicht bestätigt werden.'
  }
  return
}
if ($Mode -eq 'Unregister') {
  if (Get-ScheduledTask -TaskName $taskName -ErrorAction SilentlyContinue) {
    Unregister-ScheduledTask -TaskName $taskName -Confirm:$false
    if (Get-ScheduledTask -TaskName $taskName -ErrorAction SilentlyContinue) { throw 'Bridge-Wiederanlauf konnte nicht entfernt werden.' }
  }
  return
}
function Test-Watcher {
  return [bool](Get-Process 'DaltonDashboardBridge' -ErrorAction SilentlyContinue | Where-Object { $_.Path -eq $target } | Select-Object -First 1)
}
function Test-Ready {
  return (Test-Path -LiteralPath $target -PathType Leaf) -and
    (Test-Path -LiteralPath (Join-Path $TargetDir 'config.json') -PathType Leaf) -and
    !(Test-Path -LiteralPath (Join-Path $TargetDir 'pending-enrollment.json'))
}
if (!(Test-Ready) -or (Test-Watcher) -or (Test-Path -LiteralPath $lock)) { return }
try {
  New-Item -ItemType Directory -Path $lock -ErrorAction Stop | Out-Null
} catch {
  if (Test-Path -LiteralPath $lock) { return }
  throw
}
$owner = [Guid]::NewGuid().ToString('N')
$marker = Join-Path $lock 'owner'
try {
  Set-Content -LiteralPath $marker -Value $owner -Encoding Ascii
  if ((Test-Ready) -and !(Test-Watcher)) {
    Start-Process -FilePath $target -WorkingDirectory $TargetDir -ArgumentList '--watch' -WindowStyle Hidden
  }
} finally {
  if ((Test-Path -LiteralPath $marker) -and (Get-Content -LiteralPath $marker -Raw).Trim() -ceq $owner) {
    Remove-Item -LiteralPath $marker -Force
    Remove-Item -LiteralPath $lock
  }
}
