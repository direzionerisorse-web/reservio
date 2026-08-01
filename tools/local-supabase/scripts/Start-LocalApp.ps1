[CmdletBinding()]
param(
  [ValidateRange(1024, 65535)]
  [int]$Port = 3000
)

. (Join-Path $PSScriptRoot "LocalSupabase.Common.ps1")
[void](Assert-LocalSupabaseBoundary)
$local = Get-LocalStatusEnvironment

$previous = @{}
$environment = @{
  NEXT_PUBLIC_SUPABASE_URL = $local.API_URL
  SUPABASE_URL = $local.API_URL
  NEXT_PUBLIC_SUPABASE_ANON_KEY = $local.ANON_KEY
  SUPABASE_ANON_KEY = $local.ANON_KEY
  SUPABASE_SERVICE_ROLE_KEY = $local.SERVICE_ROLE_KEY
}

foreach ($name in $environment.Keys) {
  $previous[$name] = [Environment]::GetEnvironmentVariable($name, "Process")
  [Environment]::SetEnvironmentVariable($name, $environment[$name], "Process")
}

try {
  $repoRoot = (Resolve-Path (Join-Path $script:LocalRoot "..\..")).Path
  Push-Location $repoRoot
  try {
    Write-Output "Avvio app locale su http://127.0.0.1:$Port con Supabase isolato; chiavi non stampate."
    & npm run dev -- --hostname 127.0.0.1 --port $Port
    if ($LASTEXITCODE -ne 0) { throw "npm run dev ha restituito exit code $LASTEXITCODE." }
  } finally {
    Pop-Location
  }
} finally {
  foreach ($name in $previous.Keys) {
    [Environment]::SetEnvironmentVariable($name, $previous[$name], "Process")
  }
}
