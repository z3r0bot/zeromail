# Test Server Startup
cd C:\Projects\ZeroMail\zeromail\backend

Write-Host "Starting server..." -ForegroundColor Green
$env:NODE_ENV="development"

# Try to start and capture output
try {
    node dist/app.js
} catch {
    Write-Host "Error: $_" -ForegroundColor Red
    Write-Host "Stack: $($_.ScriptStackTrace)" -ForegroundColor Red
}
