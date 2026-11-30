$ErrorActionPreference = "Stop"

$targetDir = Join-Path $env:LOCALAPPDATA "DaltonDashboardBridge"
$target = Join-Path $targetDir "DaltonDashboardBridge.exe"
$configFile = Join-Path $targetDir "config.json"

if (-not (Test-Path $target) -or -not (Test-Path $configFile)) {
  Write-Host "Die Dalton Dashboard Bridge ist nicht eingerichtet."
  Read-Host "Enter zum Schließen"
  exit 1
}
$config = Get-Content $configFile -Raw | ConvertFrom-Json
if ($config.characterSlug -ne "cole-dalton") {
  Write-Host "Einrichtungscodes können nur auf Coles Hub-Rechner erzeugt werden."
  Read-Host "Enter zum Schließen"
  exit 1
}

Write-Host "Einrichtungscode erstellen"
Write-Host ""
Write-Host "1) Chucky Dalton"
Write-Host "2) Dolly Dalton"
Write-Host "3) Viola Dalton"
$choice = Read-Host "Auswahl"

switch ($choice) {
  "1" { $slug = "chucky-dalton" }
  "2" { $slug = "dolly-dalton" }
  "3" { $slug = "viola-dalton" }
  default {
    Write-Host "Ungültige Auswahl."
    Read-Host "Enter zum Schließen"
    exit 1
  }
}

$native = New-Object System.Diagnostics.Process
try {
  $native.StartInfo.FileName = $target
  $native.StartInfo.WorkingDirectory = $targetDir
  $native.StartInfo.Arguments = '--create-enroll ' + $slug
  $native.StartInfo.UseShellExecute = $false
  $native.StartInfo.CreateNoWindow = $true
  $native.StartInfo.RedirectStandardOutput = $true
  $native.StartInfo.RedirectStandardError = $true
  $native.StartInfo.StandardOutputEncoding = [Text.Encoding]::UTF8
  $native.StartInfo.StandardErrorEncoding = [Text.Encoding]::UTF8
  if (!$native.Start()) { throw "Die Bridge konnte nicht gestartet werden." }
  $outputTask = $native.StandardOutput.ReadToEndAsync()
  $errorTask = $native.StandardError.ReadToEndAsync()
  $native.WaitForExit()
  $output = $outputTask.GetAwaiter().GetResult()
  $errors = $errorTask.GetAwaiter().GetResult()
  $exitCode = $native.ExitCode
} finally {
  $native.Dispose()
}

if ($exitCode -ne 0) {
  if (![string]::IsNullOrWhiteSpace($errors)) { Write-Host ($errors.TrimEnd()) }
  Read-Host "Enter zum Schließen"
  exit 1
}
$codes = @($output -split '\r?\n' | Where-Object { $_ -cmatch '\Adalton-[A-Za-z0-9_-]{32}\z' })
if ($codes.Count -ne 1) {
  throw "Es konnte kein eindeutiger Einrichtungscode gelesen werden."
}

Set-Clipboard -Value $codes[0]
Write-Host ""
Write-Host ($output.TrimEnd())
Write-Host ""
Write-Host "Der Einrichtungscode wurde in die Zwischenablage kopiert."
Write-Host "Er ist 24 Stunden gültig und kann genau einmal verwendet werden."
Read-Host "Enter zum Schließen"
