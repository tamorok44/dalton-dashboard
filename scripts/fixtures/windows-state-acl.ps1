$ErrorActionPreference = 'Stop'
$root = Join-Path ([IO.Path]::GetTempPath()) ('dalton-acl-' + [Guid]::NewGuid().ToString('N'))
$helper = Join-Path $PSScriptRoot '../../bridge/protect-windows-state.ps1'
$user = [Security.Principal.WindowsIdentity]::GetCurrent().User.Value
$system = 'S-1-5-18'
function Assert-Access([string]$Path, [Nullable[bool]]$Protected) {
  $acl = Get-Acl -LiteralPath $Path
  if ($null -ne $Protected -and $acl.AreAccessRulesProtected -ne $Protected) { throw "Unerwartete Vererbung in Testdatei" }
  $rules = @($acl.GetAccessRules($true, $true, [Security.Principal.SecurityIdentifier]))
  if ($rules.Count -ne 2 -or @($rules | Where-Object { $_.IdentityReference.Value -notin @($user,$system) }).Count -ne 0) {
    throw "Die Testdatei hat nicht genau die beiden vorgesehenen Zugriffsrollen"
  }
}
try {
  New-Item -ItemType Directory -Path $root | Out-Null
  $dir = Join-Path $root 'state'
  New-Item -ItemType Directory -Path $dir | Out-Null
  & $helper -Path $dir -Directory
  Assert-Access $dir $true
  $file = Join-Path $dir 'config.json'
  Set-Content -LiteralPath $file -Value '{"fixture":true}' -Encoding Ascii
  Assert-Access $file $false
  & $helper -Path $file
  Assert-Access $file $true
  Copy-Item -LiteralPath $file -Destination (Join-Path $dir 'restored.json')
  Assert-Access (Join-Path $dir 'restored.json') $null
  $junction = Join-Path $root 'junction'
  New-Item -ItemType Junction -Path $junction -Target $dir | Out-Null
  try {
    $rejected = $false
    try { & $helper -Path $junction -Directory } catch { $rejected = $true }
    if (!$rejected) { throw 'Junction accepted' }
  } finally { [IO.Directory]::Delete($junction) }
  Write-Output 'Isolierte Windows-ACL-, Kopier- und Junction-Prüfung bestanden.'
} finally {
  if (Test-Path -LiteralPath $root) { Remove-Item -LiteralPath $root -Recurse -Force }
}
