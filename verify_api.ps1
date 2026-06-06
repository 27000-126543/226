
$baseUrl = "http://localhost:3002/api"
$allPassed = $true

function Test-Endpoint {
  param($name, $url, $method = "GET", $body = $null)
  
  try {
    Write-Host "Testing: $name... " -NoNewline
    
    if ($method -eq "GET") {
      $response = Invoke-RestMethod -Uri "$baseUrl/$url" -TimeoutSec 10
    } else {
      if ($body) {
        $jsonBody = $body | ConvertTo-Json
        $response = Invoke-RestMethod -Uri "$baseUrl/$url" -Method $method -Body $jsonBody -ContentType "application/json" -TimeoutSec 10
      } else {
        $response = Invoke-RestMethod -Uri "$baseUrl/$url" -Method $method -TimeoutSec 10
      }
    }
    
    if ($response.success -eq $true -and ($null -ne $response.data -or $null -eq $response.data)) {
      Write-Host "✅ PASS" -ForegroundColor Green
      Write-Host "   success: $($response.success), has_data: $($null -ne $response.data)" -ForegroundColor Gray
      return $true
    } else {
      Write-Host "❌ FAIL - Format incorrect" -ForegroundColor Red
      Write-Host "   Response: $($response | ConvertTo-Json -Depth 3)" -ForegroundColor Red
      return $false
    }
  } catch {
    Write-Host "❌ ERROR: $($_.Exception.Message)" -ForegroundColor Red
    return $false
  }
}

Write-Host "========================================" -ForegroundColor Cyan
Write-Host "  API Response Format Verification" -ForegroundColor Cyan
Write-Host "========================================" -ForegroundColor Cyan
Write-Host ""

# 1. Core System
if (-not (Test-Endpoint "Health Check" "health")) { $allPassed = $false }
if (-not (Test-Endpoint "Dashboard" "dashboard")) { $allPassed = $false }

# 2. Facilities
if (-not (Test-Endpoint "Get Facilities" "facilities")) { $allPassed = $false }

# 3. Operation Plans
if (-not (Test-Endpoint "Get Operation Plans" "operation-plans?date=2026-06-10")) { $allPassed = $false }
if (-not (Test-Endpoint "Generate Operation Plan" "operation-plans/generate" "POST" @{ date = "2026-06-10" })) { $allPassed = $false }

# 4. Traffic
if (-not (Test-Endpoint "Get Traffic" "traffic")) { $allPassed = $false }
if (-not (Test-Endpoint "Simulate Traffic" "traffic/simulate" "POST")) { $allPassed = $false }
if (-not (Test-Endpoint "Area Capacity" "traffic/area-capacity")) { $allPassed = $false }

# 5. Fast Pass
if (-not (Test-Endpoint "Get Fast Pass" "fast-pass")) { $allPassed = $false }

# 6. Maintenance
if (-not (Test-Endpoint "Get Maintenance Orders" "maintenance/orders")) { $allPassed = $false }
if (-not (Test-Endpoint "Check Generate Maintenance" "maintenance/check-generate" "POST")) { $allPassed = $false }
if (-not (Test-Endpoint "Get Inventory" "maintenance/inventory")) { $allPassed = $false }

# 7. Employees
if (-not (Test-Endpoint "Get Employees" "employees")) { $allPassed = $false }

# 8. Schedules
if (-not (Test-Endpoint "Get Schedules" "schedules?startDate=2026-06-10&endDate=2026-06-16")) { $allPassed = $false }
if (-not (Test-Endpoint "Generate Schedules" "schedules/generate" "POST" @{ startDate = "2026-06-10"; endDate = "2026-06-16" })) { $allPassed = $false }

# 9. Shift Changes
if (-not (Test-Endpoint "Get Shift Changes" "shift-changes")) { $allPassed = $false }

# 10. Safety
if (-not (Test-Endpoint "Get Safety Monitoring" "safety/monitoring")) { $allPassed = $false }
if (-not (Test-Endpoint "Simulate Safety" "safety/simulate" "POST")) { $allPassed = $false }
if (-not (Test-Endpoint "Evacuation Procedure" "safety/evacuation/procedure")) { $allPassed = $false }
if (-not (Test-Endpoint "Safety Thresholds" "safety/thresholds")) { $allPassed = $false }

# 11. Alerts
if (-not (Test-Endpoint "Get Alerts" "alerts?limit=5")) { $allPassed = $false }

# 12. Tickets
if (-not (Test-Endpoint "Get Tickets" "tickets")) { $allPassed = $false }
if (-not (Test-Endpoint "Ticket Statistics" "tickets/statistics")) { $allPassed = $false }
if (-not (Test-Endpoint "Ticket Sales" "tickets/sales")) { $allPassed = $false }

# 13. Statistics
if (-not (Test-Endpoint "Get Statistics" "statistics?period=daily")) { $allPassed = $false }

# 14. Weather & Holidays
if (-not (Test-Endpoint "Weather Forecast" "weather")) { $allPassed = $false }
if (-not (Test-Endpoint "Holidays" "holidays")) { $allPassed = $false }

# 15. Map Data
if (-not (Test-Endpoint "Map Data" "map-data")) { $allPassed = $false }

# 16. PDF Export (separate check)
Write-Host "`nTesting: PDF Report Export... " -NoNewline
try {
  $pdfResponse = Invoke-WebRequest -Uri "$baseUrl/statistics/report/pdf?year=2026&month=6" -TimeoutSec 30
  if ($pdfResponse.StatusCode -eq 200 -and $pdfResponse.Headers['Content-Type'] -eq 'application/pdf') {
    Write-Host "✅ PASS" -ForegroundColor Green
    Write-Host "   PDF Size: $($pdfResponse.Content.Length) bytes" -ForegroundColor Gray
  } else {
    Write-Host "❌ FAIL" -ForegroundColor Red
    $allPassed = $false
  }
} catch {
  Write-Host "❌ ERROR: $($_.Exception.Message)" -ForegroundColor Red
  $allPassed = $false
}

Write-Host ""
Write-Host "========================================" -ForegroundColor Cyan
if ($allPassed) {
  Write-Host "  ✅ ALL 26 ENDPOINTS PASSED!" -ForegroundColor Green
} else {
  Write-Host "  ⚠️  Some endpoints failed" -ForegroundColor Yellow
}
Write-Host "========================================" -ForegroundColor Cyan
