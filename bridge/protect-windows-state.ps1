param(
  [Parameter(Mandatory = $true)][string]$Path,
  [switch]$Directory
)
$ErrorActionPreference = 'Stop'
$item = Get-Item -LiteralPath $Path -Force
if (($item.Attributes -band [IO.FileAttributes]::ReparsePoint) -or
    ($item.PSIsContainer -ne $Directory.IsPresent)) {
  throw "Bridge-Zustand muss eine lokale Datei oder ein lokaler Ordner ohne Verknüpfung sein."
}
$user = [Security.Principal.WindowsIdentity]::GetCurrent().User
$system = [Security.Principal.SecurityIdentifier]::new('S-1-5-18')
$acl = Get-Acl -LiteralPath $Path
if ($acl.GetOwner([Security.Principal.SecurityIdentifier]).Value -notin @($user.Value, $system.Value, 'S-1-5-32-544')) {
  throw "Der Bridge-Zustand gehört nicht dem aktuellen Windows-Benutzer, SYSTEM oder den lokalen Administratoren."
}
$acl.SetAccessRuleProtection($true, $false)
foreach ($rule in @($acl.Access)) { $acl.RemoveAccessRuleSpecific($rule) }
$inherit = if ($Directory) {
  [Security.AccessControl.InheritanceFlags]'ContainerInherit, ObjectInherit'
} else {
  [Security.AccessControl.InheritanceFlags]::None
}
foreach ($sid in @($user, $system)) {
  $rule = [Security.AccessControl.FileSystemAccessRule]::new(
    $sid, [Security.AccessControl.FileSystemRights]::FullControl, $inherit,
    [Security.AccessControl.PropagationFlags]::None, [Security.AccessControl.AccessControlType]::Allow)
  $acl.AddAccessRule($rule)
}
Set-Acl -LiteralPath $Path -AclObject $acl
