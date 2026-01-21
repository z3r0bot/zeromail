# 🚀 ZeroMail Quick Start Guide

## ✅ CURRENT STATUS

**Code**: ✅ **Compiled Successfully**  
**Docker**: ⚠️ **Not Running Yet**

---

## 📍 IMPORTANT: Directory Structure

The project is in: `C:\Projects\ZeroMail\zeromail\`

**Backend code**: `zeromail\backend\`  
**Docker config**: `zeromail\docker-compose.yml` (root)

---

## 🧪 TESTING STEPS

### **Step 1: Navigate to Project Root**
```powershell
cd C:\Projects\ZeroMail\zeromail
```

### **Step 2: Start Docker Services**
```powershell
docker compose up -d
```

**If you get Docker Hub auth error**, try:
```powershell
docker login
# Enter your Docker Hub credentials
docker compose up -d
```

### **Step 3: Verify Services Are Running**
```powershell
docker compose ps
```

**Expected**: 3 services running (postgres, redis, mailhog)

### **Step 4: Verify Database**
```powershell
cd backend
npm run verify-db
```

**Expected Output**:
```
✅ Database connected successfully
✅ Tables found: users, emails, sessions, audit_logs
✅ Test user exists: test@zerodomain.co
```

### **Step 5: Start Backend Server**
```powershell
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

### **Step 6: Test Health Endpoint**
Open a new terminal:
```powershell
curl http://localhost:3000/health
```

Or open in browser: http://localhost:3000/health

---

## 🔐 TEST AUTHENTICATION

### **Register User**
```powershell
curl -X POST http://localhost:3000/api/v1/auth/register `
  -H "Content-Type: application/json" `
  -d '{
    "username": "testuser",
    "email": "test@zerodomain.co",
    "password": "SecurePass123!",
    "publicKey": "-----BEGIN PGP PUBLIC KEY BLOCK-----\nTestKey\n-----END PGP PUBLIC KEY BLOCK-----",
    "encryptedPrivateKey": "encrypted_data"
  }'
```

### **Login**
```powershell
curl -X POST http://localhost:3000/api/v1/auth/login `
  -H "Content-Type: application/json" `
  -d '{
    "email": "test@zerodomain.co",
    "password": "SecurePass123!"
  }'
```

**Save the `accessToken` from response!**

### **Get Profile** (Replace TOKEN)
```powershell
curl http://localhost:3000/api/v1/auth/me `
  -H "Authorization: Bearer TOKEN"
```

---

## 📊 WHAT'S READY

✅ **TypeScript compiles** (0 errors)  
✅ **All code files created** (15 files)  
✅ **Authentication system complete**  
✅ **Security features implemented**  
✅ **Database schema ready**  
✅ **API endpoints ready**

---

## 🐛 TROUBLESHOOTING

### **"Could not read package.json"**
**Solution**: Make sure you're in `zeromail\backend\` directory
```powershell
cd C:\Projects\ZeroMail\zeromail\backend
```

### **Docker Services Won't Start**
1. Check Docker Desktop is running
2. Try: `docker compose down` then `docker compose up -d`
3. Check logs: `docker compose logs postgres`

### **Database Connection Fails**
1. Verify services: `docker compose ps`
2. Check `.env` file has correct `DATABASE_URL`
3. Wait 10 seconds after starting Docker (Postgres needs time to initialize)

---

## 📁 PROJECT STRUCTURE

```
C:\Projects\ZeroMail\zeromail\
├── backend\              ← Backend code here
│   ├── src\
│   ├── dist\             ← Compiled JavaScript
│   ├── package.json
│   └── .env
├── frontend\             ← (Empty for now)
├── docker-compose.yml    ← Docker config
└── README.md
```

---

## 🎯 NEXT STEPS

1. **Start Docker**: `docker compose up -d`
2. **Verify Database**: `npm run verify-db`
3. **Start Server**: `npm run dev`
4. **Test Endpoints**: Use curl commands above

**Status**: Ready to test! 🚀
