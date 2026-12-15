param([switch]$LocalOnly)
$ErrorActionPreference = 'Stop'
if (-not [OperatingSystem]::IsWindows()) { throw 'Run this on the ServeHub Windows laptop in PowerShell 7.' }
if (-not ('System.Security.Cryptography.ProtectedData' -as [type])) { Add-Type -AssemblyName System.Security }
$base = 'https://servehub-backend-f1e9.onrender.com/api'
$dest = Join-Path $env:LOCALAPPDATA ('ServeHubPrivateBackups/' + [DateTime]::UtcNow.ToString('yyyyMMdd-HHmmss') + '-' + [Guid]::NewGuid().ToString('N').Substring(0,8))
$null = New-Item -ItemType Directory -Path $dest
$scope = [System.Security.Cryptography.DataProtectionScope]::CurrentUser
$entries = [System.Collections.Generic.List[object]]::new()
$failed = [System.Collections.Generic.List[object]]::new()
function Save-Encrypted([byte[]]$Bytes, [string]$Filename, [string]$ProviderId) {
  if ($Bytes.Length -eq 0) { throw 'The file is empty.' }
  $name = ('{0:000000}.dpapi' -f ($entries.Count + 1))
  $path = Join-Path $dest $name
  $hash = [Convert]::ToHexString([Security.Cryptography.SHA256]::HashData($Bytes))
  $cipher = [Security.Cryptography.ProtectedData]::Protect($Bytes, $null, $scope)
  [IO.File]::WriteAllBytes($path, $cipher)
  $roundTrip = [Security.Cryptography.ProtectedData]::Unprotect([IO.File]::ReadAllBytes($path), $null, $scope)
  try {
    if ([Convert]::ToHexString([Security.Cryptography.SHA256]::HashData($roundTrip)) -ne $hash) {
      throw 'The encrypted backup failed verification.'
    }
    $entries.Add(@{ filename = $Filename; providerId = $ProviderId; file = $name; bytes = $Bytes.Length; sha256 = $hash })
  } finally { [Array]::Clear($roundTrip, 0, $roundTrip.Length) }
}
try {
  if ($LocalOnly) {
    $uploadDir = Join-Path $PSScriptRoot 'backend/uploads'
    foreach ($file in Get-ChildItem -LiteralPath $uploadDir -File | Where-Object { $_.Name -ne '.gitkeep' }) {
      $bytes = [IO.File]::ReadAllBytes($file.FullName)
      try { Save-Encrypted $bytes $file.Name '' }
      finally { [Array]::Clear($bytes, 0, $bytes.Length) }
    }
  } else {
    $email = Read-Host 'ServeHub admin email'
    $secret = Read-Host 'ServeHub admin password (hidden)' -AsSecureString
    $bstr = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($secret)
    try {
      $body = @{ email = $email; password = [Runtime.InteropServices.Marshal]::PtrToStringBSTR($bstr) } | ConvertTo-Json -Compress
      $login = Invoke-RestMethod -Method Post -Uri "$base/auth/login" -ContentType 'application/json' -Body $body -MaximumRedirection 0 -TimeoutSec 120
    } finally {
      [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($bstr)
      $body = $null
      $secret.Dispose()
    }
    if ($login.user.role -ne 'admin' -or -not $login.token) { throw 'Sign in with the ServeHub administrator account.' }
    $headers = @{ Authorization = 'Bearer ' + $login.token }
    $seen = [Collections.Generic.HashSet[string]]::new([StringComparer]::Ordinal)
    $page = 1
    $files = [Collections.Generic.List[object]]::new()
    do {
      $list = Invoke-RestMethod -Uri "$base/admin/providers?page=$page&limit=50" -Headers $headers -MaximumRedirection 0 -TimeoutSec 120
      foreach ($provider in $list.providers) {
        $id = [string]$provider._id
        if ($id -notmatch '^[a-fA-F0-9]{24}$') { throw 'An unexpected provider ID was returned.' }
        foreach ($entry in @($provider.profilePhoto) + @($provider.documents)) {
          if (-not $entry -or -not $entry.filename) { continue }
          $filename = [string]$entry.filename
          if ($filename -notmatch '^[a-zA-Z0-9][a-zA-Z0-9._-]{0,180}$') { throw 'An unexpected filename was returned.' }
          $key = "$id/$filename"
          if ($seen.Add($key)) { $files.Add(@{ id = $id; filename = $filename; size = [long]$entry.size; mime = [string]$entry.mimetype }) }
        }
      }
      $page++
    } while ($page -le $list.pagination.pages)
    foreach ($file in $files) {
      $failure = $null
      try {
        $reply = Invoke-WebRequest -Uri "$base/admin/providers/$($file.id)/files/$([Uri]::EscapeDataString($file.filename))" -Headers $headers -MaximumRedirection 0 -SkipHttpErrorCheck -TimeoutSec 120
        if ($reply.StatusCode -ne 200) {
          $failure = "HTTP $($reply.StatusCode)"
        } elseif ([string]$reply.Headers['Content-Type'][0] -notlike "$($file.mime)*") {
          $failure = 'Unexpected content type'
        } else {
          $bytes = $reply.RawContentStream.ToArray()
          try {
            if ($bytes.Length -ne $file.size) { $failure = 'Size did not match' }
            else { Save-Encrypted $bytes $file.filename $file.id }
          } finally { [Array]::Clear($bytes, 0, $bytes.Length) }
        }
      } catch { $failure = 'Download or backup verification failed' }
      if ($failure) { $failed.Add(@{ providerId = $file.id; filename = $file.filename; error = $failure }) }
    }
    $headers = $null
    $login = $null
  }
} finally {
  $manifest = @{ mode = $(if ($LocalOnly) { 'local' } else { 'production' }); files = $entries; unavailable = $failed } | ConvertTo-Json -Depth 6
  $manifestBytes = [Text.Encoding]::UTF8.GetBytes($manifest)
  try { [IO.File]::WriteAllBytes((Join-Path $dest 'manifest.dpapi'), [Security.Cryptography.ProtectedData]::Protect($manifestBytes, $null, $scope)) }
  finally { [Array]::Clear($manifestBytes, 0, $manifestBytes.Length) }
}
Write-Output "Verified and encrypted: $($entries.Count). Unavailable or failed: $($failed.Count)."
Write-Output "Saved on this Windows account at: $dest"
if ($failed.Count -gt 0) { throw 'Backup is incomplete. Do not redeploy until unavailable files are accounted for.' }
