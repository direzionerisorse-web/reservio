[CmdletBinding()]
param()

. (Join-Path $PSScriptRoot "LocalSupabase.Common.ps1")
[void](Assert-LocalSupabaseBoundary)

$password = [Environment]::GetEnvironmentVariable("WEPAX_LOCAL_TEST_PASSWORD", "Process")
if ([string]::IsNullOrWhiteSpace($password)) {
  throw "WEPAX_LOCAL_TEST_PASSWORD non impostata nel processo."
}

$local = Get-LocalStatusEnvironment
$apiUrl = $local.API_URL.TrimEnd('/')

function Get-LocalAccessToken {
  param([Parameter(Mandatory)][string]$Email)
  $body = @{ email = $Email; password = $password } | ConvertTo-Json
  $response = Invoke-RestMethod -Method Post -Uri "$apiUrl/auth/v1/token?grant_type=password" -Headers @{
    apikey = $local.ANON_KEY
    "Content-Type" = "application/json"
  } -Body $body
  if (-not $response.access_token) { throw "Login fixture locale fallito per $Email." }
  return [string]$response.access_token
}

function Get-AuthHeaders {
  param([Parameter(Mandatory)][string]$Token)
  return @{
    apikey = $local.ANON_KEY
    Authorization = "Bearer $Token"
    "Content-Type" = "application/json"
  }
}

function Assert-Count {
  param([Parameter(Mandatory)]$Rows, [Parameter(Mandatory)][int]$Expected, [Parameter(Mandatory)][string]$Label)
  $actual = @($Rows).Count
  if ($actual -ne $Expected) { throw "${Label}: attesi $Expected record, ricevuti $actual." }
}

function Assert-HttpFailure {
  param([Parameter(Mandatory)][scriptblock]$Action, [Parameter(Mandatory)][int[]]$AllowedStatus, [Parameter(Mandatory)][string]$Label)
  try {
    & $Action | Out-Null
  } catch {
    $status = [int]$_.Exception.Response.StatusCode
    if ($status -in $AllowedStatus) { return }
    throw "${Label}: HTTP inatteso $status."
  }
  throw "${Label}: la richiesta vietata e stata accettata."
}

$tenantA = "10000000-0000-4000-8000-000000000001"
$tenantB = "20000000-0000-4000-8000-000000000002"
$ownerAHeaders = Get-AuthHeaders (Get-LocalAccessToken "owner-a@wepax.local")
$staffAHeaders = Get-AuthHeaders (Get-LocalAccessToken "staff-a@wepax.local")

$ownReservations = Invoke-RestMethod -Method Get -Uri "$apiUrl/rest/v1/reservations?select=id,restaurant_id&restaurant_id=eq.$tenantA" -Headers $ownerAHeaders
Assert-Count $ownReservations 2 "Visibilita prenotazioni tenant A"

$foreignReservations = Invoke-RestMethod -Method Get -Uri "$apiUrl/rest/v1/reservations?select=id,restaurant_id&restaurant_id=eq.$tenantB" -Headers $ownerAHeaders
Assert-Count $foreignReservations 0 "Isolamento prenotazioni tenant B"

$ownInquiries = Invoke-RestMethod -Method Get -Uri "$apiUrl/rest/v1/event_inquiries?select=id,restaurant_id&restaurant_id=eq.$tenantA" -Headers $ownerAHeaders
Assert-Count $ownInquiries 1 "Visibilita richieste evento tenant A"

$foreignInquiries = Invoke-RestMethod -Method Get -Uri "$apiUrl/rest/v1/event_inquiries?select=id,restaurant_id&restaurant_id=eq.$tenantB" -Headers $ownerAHeaders
Assert-Count $foreignInquiries 0 "Isolamento richieste evento tenant B"

$staffDeleteHeaders = $staffAHeaders + @{ Prefer = "return=minimal" }
Invoke-RestMethod -Method Delete -Uri "$apiUrl/rest/v1/event_inquiries?id=eq.15000000-0000-4000-8000-000000000001" -Headers $staffDeleteHeaders | Out-Null
$inquiriesAfterStaffDelete = Invoke-RestMethod -Method Get -Uri "$apiUrl/rest/v1/event_inquiries?select=id&restaurant_id=eq.$tenantA" -Headers $ownerAHeaders
Assert-Count $inquiriesAfterStaffDelete 1 "Diniego cancellazione richieste evento per staff"

$foreignInsert = @{
  restaurant_id = $tenantB; name = "Tentativo cross tenant"; phone = "+390000000099"
  date = (Get-Date).ToString("yyyy-MM-dd"); time = "21:00"; pax = 2; status = "confirmed"
} | ConvertTo-Json
Assert-HttpFailure -AllowedStatus @(401, 403) -Label "Insert prenotazione cross tenant" -Action {
  Invoke-RestMethod -Method Post -Uri "$apiUrl/rest/v1/reservations" -Headers $ownerAHeaders -Body $foreignInsert
}

$staffAnalytics = @{
  restaurant_id = $tenantA; date = "2099-12-31"; total_reservations = 1; total_guests = 2
} | ConvertTo-Json
Assert-HttpFailure -AllowedStatus @(401, 403) -Label "Scrittura analytics con ruolo staff" -Action {
  Invoke-RestMethod -Method Post -Uri "$apiUrl/rest/v1/analytics_daily_summary" -Headers $staffAHeaders -Body $staffAnalytics
}

$rpcBody = @{ p_restaurant_id = $tenantB } | ConvertTo-Json
Assert-HttpFailure -AllowedStatus @(400, 401, 403) -Label "Cambio ristorante cross tenant" -Action {
  Invoke-RestMethod -Method Post -Uri "$apiUrl/rest/v1/rpc/set_active_restaurant" -Headers $ownerAHeaders -Body $rpcBody
}

Write-Output "PASS isolamento locale: tenant, ruolo staff e cambio ristorante cross-tenant bloccati."
