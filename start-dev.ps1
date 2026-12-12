# Start MongoDB (if port 27017 is not open), ML Service, Express Backend, and React Frontend
$root = Split-Path -Parent $MyInvocation.MyCommand.Path

$mongoCheck = Test-NetConnection -ComputerName 127.0.0.1 -Port 27017 -WarningAction SilentlyContinue
if (-not $mongoCheck.TcpTestSucceeded) {
    Write-Host "Starting local MongoDB on port 27017..." -ForegroundColor Cyan
    Start-Process powershell -ArgumentList "-NoExit", "-Command", "Set-Location '$root\backend'; node scripts\start-mongo.js"
    Start-Sleep -Seconds 3
}

Write-Host "Starting DefectLens ML Service (port 8000)..." -ForegroundColor Cyan
Start-Process powershell -ArgumentList "-NoExit", "-Command", "Set-Location '$root\ml-service'; python main.py"

Write-Host "Starting DefectLens Express Backend (port 5000)..." -ForegroundColor Cyan
Start-Process powershell -ArgumentList "-NoExit", "-Command", "Set-Location '$root\backend'; npm.cmd run dev"

Write-Host "Starting DefectLens React Frontend (port 5173)..." -ForegroundColor Cyan
Start-Process powershell -ArgumentList "-NoExit", "-Command", "Set-Location '$root\frontend'; npm.cmd run dev"

Write-Host "All services launched. Open http://localhost:5173 in your browser." -ForegroundColor Green
