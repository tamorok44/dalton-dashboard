$ErrorActionPreference = 'Stop'
$root = Join-Path $env:RUNNER_TEMP ('dalton-watchdog-' + [guid]::NewGuid().ToString('N'))
$dir = Join-Path $root 'isolated bridge'
$exe = Join-Path $dir 'DaltonDashboardBridge.exe'
$watchdog = Join-Path $dir 'watch-windows.ps1'
$lock = "$dir.mutation.lock"
function Get-Watcher {
  @(Get-Process DaltonDashboardBridge -ErrorAction SilentlyContinue | Where-Object { $_.Path -eq $exe })
}
function Wait-Watcher {
  param([int]$OldPid = 0)
  $end = (Get-Date).AddSeconds(90)
  do {
    $watchers = @(Get-Watcher)
    if ($watchers.Count -gt 1) { throw 'Duplicate native watcher' }
    if ($watchers.Count -eq 1 -and $watchers[0].Id -ne $OldPid) { return $watchers[0] }
    Start-Sleep -Seconds 1
  } while ((Get-Date) -lt $end)
  throw 'Scheduled automatic restart not observed within 90 seconds'
}
try {
  New-Item -ItemType Directory -Path $dir -Force | Out-Null
  Copy-Item -LiteralPath (Join-Path $PSScriptRoot '../../bridge/watch-windows.ps1') -Destination $watchdog
  $fixture = Join-Path $root 'fixture.mjs'
  Set-Content -LiteralPath $fixture -Encoding Ascii -Value "if(process.argv[2]!=='--watch')process.exit(2);setInterval(()=>{},1000);"
  bun build $fixture --compile --windows-hide-console --target=bun-windows-x64 --outfile $exe
  if ($LASTEXITCODE -ne 0) { throw 'Fixture compile failed' }
  Set-Content -LiteralPath (Join-Path $dir 'config.json') -Value '{}' -Encoding Ascii
  New-Item -ItemType Directory -Path $lock | Out-Null
  & $watchdog -TargetDir $dir
  if (@(Get-Watcher).Count -ne 0) { throw 'Maintenance fence ignored' }
  Remove-Item -LiteralPath $lock
  Set-Content -LiteralPath (Join-Path $dir 'pending-enrollment.json') -Value '{}' -Encoding Ascii
  & $watchdog -TargetDir $dir
  if (@(Get-Watcher).Count -ne 0) { throw 'Pending enrollment fence ignored' }
  Remove-Item -LiteralPath (Join-Path $dir 'pending-enrollment.json')
  & $watchdog -TargetDir $dir -Mode Register
  & $watchdog -TargetDir $dir
  $first = Wait-Watcher
  & $watchdog -TargetDir $dir
  if (@(Get-Watcher).Count -ne 1) { throw 'Duplicate watcher after repeated trigger' }
  $oldPid = $first.Id
  Stop-Process -Id $oldPid -Force
  Wait-Process -Id $oldPid -Timeout 10 -ErrorAction SilentlyContinue
  # No explicit start here: the actual Task Scheduler must recover the process.
  $second = Wait-Watcher -OldPid $oldPid
  & $watchdog -TargetDir $dir -Mode Unregister
  Stop-Process -Id $second.Id -Force
  Write-Host 'Windows Task Scheduler: automatic process restart and maintenance/pending fences: OK'
} finally {
  if (Test-Path -LiteralPath $watchdog) {
    & $watchdog -TargetDir $dir -Mode Unregister
  }
  @(Get-Watcher) | Stop-Process -Force -ErrorAction SilentlyContinue
  Remove-Item -LiteralPath $root -Recurse -Force -ErrorAction SilentlyContinue
}
