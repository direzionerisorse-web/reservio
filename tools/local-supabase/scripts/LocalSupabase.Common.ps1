Set-StrictMode -Version Latest
$ErrorActionPreference = "Stop"

$script:LocalProjectId = "wepax-reservio-local-e2e"
$script:LocalApiPort = 56321
$script:LocalDbPort = 56322
$script:LocalShadowPort = 56320
$script:LocalRoot = (Resolve-Path (Join-Path $PSScriptRoot "..")).Path
$script:LocalConfig = Join-Path $script:LocalRoot "supabase\config.toml"

function Get-LocalSupabaseCli {
  $candidate = Get-Command supabase.exe -ErrorAction SilentlyContinue
  if (-not $candidate) {
    $candidate = Get-Command supabase -ErrorAction SilentlyContinue
  }
  if (-not $candidate) {
    throw "Supabase CLI non trovata nel PATH."
  }
  return $candidate.Source
}

function Protect-LocalOutput {
  param([AllowNull()][string]$Text)

  if ([string]::IsNullOrWhiteSpace($Text)) { return "" }
  $safe = $Text
  $sensitiveNames = 'ANON_KEY|SERVICE_ROLE_KEY|SECRET_KEY|PUBLISHABLE_KEY|JWT_SECRET|DB_URL'
  $safe = $safe -replace "(?im)(`"?(?:$sensitiveNames)`"?\s*:\s*)`"[^`"]*`"", '$1"[REDACTED]"'
  $safe = $safe -replace "(?im)((?:$sensitiveNames)\s*=\s*)\S+", '$1[REDACTED]'
  $safe = $safe -replace '(?i)Bearer\s+[A-Za-z0-9._-]+', 'Bearer [REDACTED]'
  return $safe
}

function Test-LocalApiUrl {
  param([Parameter(Mandatory)][string]$Url)

  $uri = $null
  if (-not [Uri]::TryCreate($Url, [UriKind]::Absolute, [ref]$uri)) { return $false }
  if ($uri.Scheme -ne "http" -or $uri.Port -ne $script:LocalApiPort) { return $false }
  return $uri.Host -in @("127.0.0.1", "localhost", "::1", "[::1]")
}

function Get-LocalStatusEnvironment {
  $cli = Get-LocalSupabaseCli
  $telemetryNames = @("SUPA_TELEMETRY", "SUPABASE_TELEMETRY_DISABLED", "DO_NOT_TRACK")
  $telemetryPrevious = @{}
  foreach ($name in $telemetryNames) {
    $telemetryPrevious[$name] = [Environment]::GetEnvironmentVariable($name, "Process")
  }
  try {
    $env:SUPA_TELEMETRY = "off"
    $env:SUPABASE_TELEMETRY_DISABLED = "1"
    $env:DO_NOT_TRACK = "1"
    $lines = & $cli --workdir $script:LocalRoot status -o env 2>$null
    if ($LASTEXITCODE -ne 0) {
      throw "Lo stack Supabase locale isolato non risulta attivo."
    }
  } finally {
    foreach ($name in $telemetryNames) {
      [Environment]::SetEnvironmentVariable($name, $telemetryPrevious[$name], "Process")
    }
  }

  $values = @{}
  foreach ($line in @($lines)) {
    if ($line -match '^([A-Z0-9_]+)=(.*)$') {
      $values[$Matches[1]] = $Matches[2].Trim().Trim('"')
    }
  }

  if (-not $values.ContainsKey("API_URL") -or -not (Test-LocalApiUrl $values.API_URL)) {
    throw "La CLI non ha restituito l'API locale attesa su 127.0.0.1:$script:LocalApiPort."
  }
  foreach ($required in @("ANON_KEY", "SERVICE_ROLE_KEY")) {
    if (-not $values.ContainsKey($required) -or [string]::IsNullOrWhiteSpace($values[$required])) {
      throw "Chiave locale $required non disponibile nello status della CLI."
    }
  }
  return $values
}

function Assert-LocalSupabaseBoundary {
  if (-not (Test-Path -LiteralPath $script:LocalConfig -PathType Leaf)) {
    throw "Config locale mancante: $script:LocalConfig"
  }

  $config = Get-Content -LiteralPath $script:LocalConfig -Raw
  if ($config -notmatch '(?m)^project_id\s*=\s*"wepax-reservio-local-e2e"\s*$') {
    throw "project_id locale inatteso: operazione rifiutata."
  }

  $linkRef = Join-Path $script:LocalRoot "supabase\.temp\project-ref"
  if (Test-Path -LiteralPath $linkRef) {
    throw "Il workdir locale contiene un project-ref remoto: operazione rifiutata."
  }

  foreach ($name in @("SUPABASE_PROJECT_ID", "SUPABASE_DB_URL", "SUPABASE_WORKDIR")) {
    $value = [Environment]::GetEnvironmentVariable($name, "Process")
    if (-not [string]::IsNullOrWhiteSpace($value)) {
      throw "Variabile pericolosa $name presente nel processo: operazione rifiutata."
    }
  }

  [void](Get-LocalSupabaseCli)
  return [pscustomobject]@{
    Root = $script:LocalRoot
    ProjectId = $script:LocalProjectId
    ApiPort = $script:LocalApiPort
    DbPort = $script:LocalDbPort
  }
}

function Test-LocalPortAvailable {
  param([Parameter(Mandatory)][int]$Port)
  $listeners = Get-NetTCPConnection -State Listen -LocalPort $Port -ErrorAction SilentlyContinue
  return -not [bool]$listeners
}

function Invoke-SafeLocalCli {
  param([Parameter(Mandatory)][string[]]$Arguments)

  $forbidden = @("--linked", "--db-url", "--all", "--include-all", "--no-backup", "--debug")
  foreach ($argument in $Arguments) {
    if ($argument -in $forbidden) {
      throw "Flag non consentito nel runner locale: $argument"
    }
  }

  $cli = Get-LocalSupabaseCli
  $safeLines = [System.Collections.Generic.List[string]]::new()
  $telemetryNames = @("SUPA_TELEMETRY", "SUPABASE_TELEMETRY_DISABLED", "DO_NOT_TRACK")
  $telemetryPrevious = @{}
  foreach ($name in $telemetryNames) {
    $telemetryPrevious[$name] = [Environment]::GetEnvironmentVariable($name, "Process")
  }
  try {
    $env:SUPA_TELEMETRY = "off"
    $env:SUPABASE_TELEMETRY_DISABLED = "1"
    $env:DO_NOT_TRACK = "1"
    & $cli --workdir $script:LocalRoot @Arguments 2>&1 | ForEach-Object {
      $safeLine = Protect-LocalOutput ([string]$_)
      if (-not [string]::IsNullOrWhiteSpace($safeLine)) {
        $safeLines.Add($safeLine)
        Write-Host $safeLine
      }
    }
    $exitCode = $LASTEXITCODE
  } finally {
    foreach ($name in $telemetryNames) {
      [Environment]::SetEnvironmentVariable($name, $telemetryPrevious[$name], "Process")
    }
  }
  if ($exitCode -ne 0) {
    $safe = ($safeLines -join [Environment]::NewLine).Trim()
    throw "Supabase CLI ha restituito exit code $exitCode.`n$safe"
  }
}
