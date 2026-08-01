[CmdletBinding()]
param(
  [Parameter(Mandatory, Position = 0)]
  [ValidateSet("Validate", "Status", "Start", "Reset", "Test", "Stop")]
  [string]$Action
)

. (Join-Path $PSScriptRoot "LocalSupabase.Common.ps1")
$boundary = Assert-LocalSupabaseBoundary

switch ($Action) {
  "Validate" {
    Write-Output "Boundary locale valida: $($boundary.ProjectId)."
  }
  "Status" {
    [void](Get-LocalStatusEnvironment)
    Write-Output "Stack locale attivo: API http://127.0.0.1:$($boundary.ApiPort), DB port $($boundary.DbPort)."
  }
  "Start" {
    try {
      [void](Get-LocalStatusEnvironment)
      Write-Output "Stack locale gia attivo: $($boundary.ProjectId)."
      break
    } catch {
      # Expected when this isolated stack is not running yet.
    }

    foreach ($port in @($script:LocalShadowPort, $boundary.ApiPort, $boundary.DbPort)) {
      if (-not (Test-LocalPortAvailable $port)) {
        throw "Porta locale $port gia occupata; nessun processo e stato terminato."
      }
    }

    [void](Invoke-SafeLocalCli @("start", "--exclude", "edge-runtime,imgproxy,logflare,mailpit,postgres-meta,storage-api,studio,supavisor,vector"))
    [void](Get-LocalStatusEnvironment)
    Write-Output "Stack locale avviato: $($boundary.ProjectId)."
  }
  "Reset" {
    [void](Get-LocalStatusEnvironment)
    [void](Invoke-SafeLocalCli @("db", "reset", "--local"))
    & (Join-Path $PSScriptRoot "Initialize-LocalFixtures.ps1")
    Write-Output "Reset locale completato con fixture isolate."
  }
  "Test" {
    [void](Get-LocalStatusEnvironment)
    & (Join-Path $PSScriptRoot "Test-LocalTenantIsolation.ps1")
  }
  "Stop" {
    [void](Invoke-SafeLocalCli @("stop", "--project-id", $script:LocalProjectId))
    Write-Output "Stack locale arrestato; volumi del solo progetto locale conservati."
  }
}
