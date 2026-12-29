# Starts AutoPulse FastAPI backend and Vite React frontend on Windows
$ErrorActionPreference = "Stop"
$root = Split-Path -Parent $PSScriptRoot

Start-Process powershell -ArgumentList "-NoExit", "-Command", "Set-Location '$root\backend'; .\.venv\Scripts\uvicorn.exe app.main:app --reload --port 8000"
Start-Process powershell -ArgumentList "-NoExit", "-Command", "Set-Location '$root\frontend'; npm run dev"

Write-Host "AutoPulse starting:" -ForegroundColor Green
Write-Host "  Backend API : http://localhost:8000/docs"
Write-Host "  Frontend UI : http://localhost:5173"
