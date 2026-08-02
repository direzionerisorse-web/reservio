[CmdletBinding()]
param()

. (Join-Path $PSScriptRoot "LocalSupabase.Common.ps1")

$boundary = Assert-LocalSupabaseBoundary
Write-Output "Boundary locale valida: $($boundary.ProjectId) su API port $($boundary.ApiPort)."
