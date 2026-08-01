[CmdletBinding()]
param()

. (Join-Path $PSScriptRoot "LocalSupabase.Common.ps1")
[void](Assert-LocalSupabaseBoundary)

$password = [Environment]::GetEnvironmentVariable("WEPAX_LOCAL_TEST_PASSWORD", "Process")
if ([string]::IsNullOrWhiteSpace($password) -or $password.Length -lt 12) {
  throw "Imposta WEPAX_LOCAL_TEST_PASSWORD nel solo processo (minimo 12 caratteri)."
}

$local = Get-LocalStatusEnvironment
$apiUrl = $local.API_URL.TrimEnd('/')
$serviceHeaders = @{
  apikey = $local.SERVICE_ROLE_KEY
  Authorization = "Bearer $($local.SERVICE_ROLE_KEY)"
  "Content-Type" = "application/json"
}

$accounts = @(
  @{ Email = "owner-a@wepax.local"; RestaurantId = "10000000-0000-4000-8000-000000000001"; Role = "owner" },
  @{ Email = "staff-a@wepax.local"; RestaurantId = "10000000-0000-4000-8000-000000000001"; Role = "staff" },
  @{ Email = "owner-b@wepax.local"; RestaurantId = "20000000-0000-4000-8000-000000000002"; Role = "owner" }
)

foreach ($account in $accounts) {
  $userBody = @{
    email = $account.Email
    password = $password
    email_confirm = $true
    app_metadata = @{ restaurant_id = $account.RestaurantId; local_fixture = $true }
  } | ConvertTo-Json -Depth 5

  $user = Invoke-RestMethod -Method Post -Uri "$apiUrl/auth/v1/admin/users" -Headers $serviceHeaders -Body $userBody
  if (-not $user.id) { throw "Creazione utente fixture non riuscita per $($account.Email)." }

  $membershipBody = @{
    restaurant_id = $account.RestaurantId
    auth_user_id = [string]$user.id
    user_id = [string]$user.id
    role = $account.Role
  } | ConvertTo-Json

  Invoke-RestMethod -Method Post -Uri "$apiUrl/rest/v1/restaurant_members" -Headers ($serviceHeaders + @{ Prefer = "return=minimal" }) -Body $membershipBody | Out-Null

  $settingsBody = @{
    auth_user_id = [string]$user.id
    active_restaurant_id = $account.RestaurantId
  } | ConvertTo-Json
  Invoke-RestMethod -Method Post -Uri "$apiUrl/rest/v1/user_settings" -Headers ($serviceHeaders + @{ Prefer = "resolution=merge-duplicates,return=minimal" }) -Body $settingsBody | Out-Null
}

Write-Output "Fixture auth locali create: 3 account, 2 tenant, nessuna credenziale salvata."
