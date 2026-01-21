# 🚀 Complete Testing Guide - ZeroMail

## ✅ CURRENT STATUS

**Docker**: ✅ All services running  
**Database**: ✅ Verified and working  
**Code**: ✅ Compiled successfully  

---

## 🎯 MANUAL TESTING STEPS

Since the server needs to run in a visible terminal to see output, here's how to test everything:

### **Step 1: Start Backend Server**

Open a **new PowerShell terminal** and run:

```powershell
cd C:\Projects\ZeroMail\zeromail\backend
npm run dev
```

**Expected Output**:
```
🔄 Connecting to database...
✅ Database connected successfully
✅ Redis connected successfully
╔════════════════════════════════════════════════════════════╗
║                    🚀 ZeroMail API Server                 ║
╚════════════════════════════════════════════════════════════╝

  Environment:  development
  Port:         3000
  Health:       http://localhost:3000/health
  API:          http://localhost:3000/api/v1

  Status:       ✅ READY FOR REQUESTS
```

**If you see errors**, they'll be displayed here. Common issues:
- Redis connection timeout (wait a few more seconds)
- Database connection (check Docker is running)
- Port 3000 already in use (change PORT in .env)

---

### **Step 2: Test Health Endpoint**

In **another PowerShell terminal**:

```powershell
Invoke-WebRequest -Uri http://localhost:3000/health -Method GET | Select-Object StatusCode, @{Name='Content';Expression={$_.Content | ConvertFrom-Json}}
```

**Expected Response**:
```json
{
  "status": "ok",
  "timestamp": "2026-01-21T...",
  "uptime": 1.234,
  "environment": "development",
  "version": "0.1.0"
}
```

---

### **Step 3: Test API Info**

```powershell
Invoke-WebRequest -Uri http://localhost:3000/api/v1 -Method GET | Select-Object StatusCode, @{Name='Content';Expression={$_.Content | ConvertFrom-Json}}
```

---

### **Step 4: Register New User**

```powershell
$body = @{
    username = "testuser2"
    email = "test2@zerodomain.co"
    password = "SecurePass123!"
    publicKey = "-----BEGIN PGP PUBLIC KEY BLOCK-----`nTestKey`n-----END PGP PUBLIC KEY BLOCK-----"
    encryptedPrivateKey = "encrypted_data_here"
} | ConvertTo-Json

$response = Invoke-WebRequest -Uri http://localhost:3000/api/v1/auth/register -Method POST -Body $body -ContentType "application/json"
$response.Content | ConvertFrom-Json | ConvertTo-Json -Depth 10
```

**Expected Response** (201 Created):
```json
{
  "success": true,
  "data": {
    "user": {
      "id": "uuid-here",
      "username": "testuser2",
      "email": "test2@zerodomain.co",
      "publicKey": "...",
      "twofaEnabled": false,
      "createdAt": "2026-01-21T..."
    },
    "accessToken": "eyJhbGc...",
    "refreshToken": "eyJhbGc...",
    "expiresIn": 86400
  }
}
```

**Save the `accessToken` from the response!**

---

### **Step 5: Login**

```powershell
$body = @{
    email = "test2@zerodomain.co"
    password = "SecurePass123!"
} | ConvertTo-Json

$response = Invoke-WebRequest -Uri http://localhost:3000/api/v1/auth/login -Method POST -Body $body -ContentType "application/json"
$response.Content | ConvertFrom-Json | ConvertTo-Json -Depth 10
```

**Save the `accessToken` from response!**

---

### **Step 6: Get Profile** (Protected Route)

```powershell
# Replace YOUR_TOKEN with the accessToken from login
$headers = @{
    "Authorization" = "Bearer YOUR_TOKEN"
}

$response = Invoke-WebRequest -Uri http://localhost:3000/api/v1/auth/me -Method GET -Headers $headers
$response.Content | ConvertFrom-Json | ConvertTo-Json -Depth 10
```

---

### **Step 7: Logout**

```powershell
$headers = @{
    "Authorization" = "Bearer YOUR_TOKEN"
}

$response = Invoke-WebRequest -Uri http://localhost:3000/api/v1/auth/logout -Method POST -Headers $headers
$response.Content | ConvertFrom-Json
```

---

### **Step 8: Test Token Revocation**

After logout, try to access `/me` again - should return 401:

```powershell
$headers = @{
    "Authorization" = "Bearer YOUR_TOKEN"
}

try {
    Invoke-WebRequest -Uri http://localhost:3000/api/v1/auth/me -Method GET -Headers $headers
} catch {
    $_.Exception.Response.StatusCode
    # Should be 401 Unauthorized
}
```

---

## 🧪 ERROR TESTING

### **Test Invalid Registration** (Missing Fields)

```powershell
$body = @{
    email = "test@test.com"
} | ConvertTo-Json

$response = Invoke-WebRequest -Uri http://localhost:3000/api/v1/auth/register -Method POST -Body $body -ContentType "application/json"
$response.Content | ConvertFrom-Json
```

**Expected**: 400 Bad Request with validation errors

---

### **Test Weak Password**

```powershell
$body = @{
    username = "test"
    email = "test@test.com"
    password = "weak"
    publicKey = "key"
    encryptedPrivateKey = "key"
} | ConvertTo-Json

$response = Invoke-WebRequest -Uri http://localhost:3000/api/v1/auth/register -Method POST -Body $body -ContentType "application/json"
$response.Content | ConvertFrom-Json
```

**Expected**: 400 Bad Request - password validation error

---

### **Test Invalid Login**

```powershell
$body = @{
    email = "wrong@test.com"
    password = "wrongpass"
} | ConvertTo-Json

try {
    $response = Invoke-WebRequest -Uri http://localhost:3000/api/v1/auth/login -Method POST -Body $body -ContentType "application/json"
} catch {
    $_.Exception.Response.StatusCode
    # Should be 401
}
```

**Expected**: 401 Unauthorized (generic message)

---

## 📊 VERIFICATION CHECKLIST

- [ ] Server starts without errors
- [ ] Health endpoint responds
- [ ] API info endpoint responds
- [ ] Registration works
- [ ] Login works
- [ ] Get profile works (with token)
- [ ] Logout works
- [ ] Token revocation works (can't access after logout)
- [ ] Rate limiting works (try 6 requests quickly)
- [ ] Validation errors work
- [ ] Audit logs created (check database)

---

## 🐛 TROUBLESHOOTING

### **Server Won't Start**

1. **Check Docker is running**:
   ```powershell
   docker compose ps
   ```

2. **Check port 3000 is free**:
   ```powershell
   netstat -ano | findstr :3000
   ```

3. **Check Redis connection**:
   ```powershell
   docker exec -it zeromail-redis redis-cli ping
   # Should return: PONG
   ```

4. **Check database connection**:
   ```powershell
   cd backend
   npm run verify-db
   ```

### **Connection Refused**

- Wait 10-15 seconds after starting server
- Check server terminal for errors
- Verify Docker services are healthy

---

## 🎉 SUCCESS CRITERIA

**All tests passing means**:
- ✅ Infrastructure working
- ✅ Authentication system working
- ✅ Security features working
- ✅ Ready for email system development!

---

**Status**: Ready to test! Start the server and run through these tests! 🚀
