
$baseUrl = "http://localhost:3002/api"
$allPassed = $true

function Test-Endpoint {
  param($name, $url, $method = "GET", $body = $null)
  
  try {
    Write-Host "Testing: $name..." -NoNewline
    if ($method -eq "GET") {
      $response = Invoke-RestMethod -Uri "$baseUrl/$url" -TimeoutSec 10
    } else {
      $response = Invoke-RestMethod -Uri "$baseUrl/$url" -Method $method -Body ($body | ConvertTo-Json) -ContentType "application/json" -TimeoutSec 10
    }
    
    if ($response.success) {
      Write-Host " ✅ PASS" -ForegroundColor Green
      return $true
    } else {
      Write-Host " ❌ FAIL: $($response.message)" -ForegroundColor Red
      return $false
    }
  } catch {
    Write-Host " ❌ ERROR: $($_.Exception.Message)" -ForegroundColor Red
    return $false
  }
}

Write-Host "========================================" -ForegroundColor Cyan
Write-Host "  Amusement Park API Integration Test" -ForegroundColor Cyan
Write-Host "========================================" -ForegroundColor Cyan
Write-Host ""

# Core System
if (-not (Test-Endpoint "Health Check" "health")) { $allPassed = $false }
if (-not (Test-Endpoint "Dashboard" "dashboard")) { $allPassed = $false }

# Facilities
if (-not (Test-Endpoint "Get Facilities" "facilities")) { $allPassed = $false }

# Operation Plan
if (-not (Test-Endpoint "Generate Operation Plan" "operation-plans/generate" "POST" @{ date = "2026-06-10" })) { $allPassed = $false }
if (-not (Test-Endpoint "Get Operation Plan" "operation-plans?date=2026-06-10")) { $allPassed = $false }

# Traffic
if (-not (Test-Endpoint "Get Traffic Data" "traffic")) { $allPassed = $false }
if (-not (Test-Endpoint "Simulate Traffic" "traffic/simulate" "POST")) { $allPassed = $false }

# Maintenance
if (-not (Test-Endpoint "Get Maintenance Orders" "maintenance/orders")) { $allPassed = $false }
if (-not (Test-Endpoint "Check Generate Maintenance" "maintenance/check-generate" "POST")) { $allPassed = $false }
if (-not (Test-Endpoint "Get Inventory" "maintenance/inventory")) { $allPassed = $false }

# Employees
if (-not (Test-Endpoint "Get Employees" "employees")) { $allPassed = $false }

# Scheduling
if (-not (Test-Endpoint "Generate Schedule" "schedules/generate" "POST" @{ startDate = "2026-06-10"; endDate = "2026-06-16" })) { $allPassed = $false }
if (-not (Test-Endpoint "Get Schedule" "schedules?startDate=2026-06-10&endDate=2026-06-16")) { $allPassed = $false }

# Safety
if (-not (Test-Endpoint "Get Safety Monitoring" "safety/monitoring")) { $allPassed = $false }
if (-not (Test-Endpoint "Simulate Safety" "safety/simulate" "POST")) { $allPassed = $false }
if (-not (Test-Endpoint "Get Safety Procedure" "safety/evacuation/procedure")) { $allPassed = $false }

# Tickets
if (-not (Test-Endpoint "Get Tickets" "tickets")) { $allPassed = $false }
if (-not (Test-Endpoint "Get Ticket Statistics" "tickets/statistics")) { $allPassed = $false }

# Alerts
if (-not (Test-Endpoint "Get Alerts" "alerts?limit=10")) { $allPassed = $false }

# Statistics
if (-not (Test-Endpoint "Get Statistics" "statistics?period=daily")) { $allPassed = $false }

# PDF Export (separate test)
Write-Host "Testing: PDF Report Export..." -NoNewline
try {
  $pdfResponse = Invoke-WebRequest -Uri "$baseUrl/statistics/report/pdf?year=2026&month=6" -TimeoutSec 30
  if ($pdfResponse.StatusCode -eq 200 -and $pdfResponse.Headers['Content-Type'] -eq 'application/pdf') {
    Write-Host " ✅ PASS ($($pdfResponse.Content.Length) bytes)" -ForegroundColor Green
  } else {
    Write-Host " ❌ FAIL" -ForegroundColor Red
    $allPassed = $false
  }
} catch {
  Write-Host " ❌ ERROR: $($_.Exception.Message)" -ForegroundColor Red
  $allPassed = $false
}

Write-Host ""
Write-Host "========================================" -ForegroundColor Cyan
if ($allPassed) {
  Write-Host "  ✅ ALL TESTS PASSED!" -ForegroundColor Green
} else {
  Write-Host "  ⚠️  Some tests failed" -ForegroundColor Yellow
}
Write-Host "========================================" -ForegroundColor Cyan
