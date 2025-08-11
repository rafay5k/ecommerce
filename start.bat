@echo off
cls
echo.
echo 🚀 Starting Mini Cart E-commerce Application...
echo.

echo 📋 Checking dependencies...
where node >nul 2>&1
if %errorlevel% neq 0 (
    echo ❌ Node.js not found. Please install Node.js from https://nodejs.org
    echo.
    echo Download from: https://nodejs.org/en/download/
    pause
    exit /b 1
)

where npm >nul 2>&1
if %errorlevel% neq 0 (
    echo ❌ npm not found. Please install Node.js from https://nodejs.org
    pause
    exit /b 1
)

echo ✅ Node.js and npm are installed
echo.

echo 📦 Installing dependencies...
call npm install
echo.

echo 🔧 Checking environment...
if exist .env (
    echo ✅ .env file found
) else (
    echo ⚠️ .env file not found - creating basic .env
    echo PORT=5000 > .env
    echo STRIPE_SECRET_KEY=sk_test_51Rokhp0HONejjUH3mcQRkJyPvDWzW5zJB5BCthZKDrOH5rp3PHMHoADIJcWWDfI6Jn32snujkJbp5NZ8JYnA1xhu004PTUACwe >> .env
    echo JWT_SECRET=mini_ecommerce_cart_jwt_secret_key_2024_secure_and_long >> .env
    echo MONGO_URI=mongodb://localhost:27017/ecom >> .env
    echo ✅ .env file created
)
echo.

echo 🔧 Starting MongoDB (if available)...
net start MongoDB >nul 2>&1
if %errorlevel% equ 0 (
    echo ✅ MongoDB started successfully
) else (
    echo ⚠️ MongoDB not started - you may need to install MongoDB or start it manually
    echo    You can try: mongod --dbpath data/db
)
echo.

echo � Checking port 5000...
netstat -ano | findstr :5000 >nul 2>&1
if %errorlevel% equ 0 (
    echo ⚠️ Port 5000 is in use. Finding and stopping the process...
    for /f "tokens=5" %%i in ('netstat -ano ^| findstr :5000') do (
        echo Killing process ID: %%i
        taskkill /PID %%i /F >nul 2>&1
    )
    echo ✅ Port 5000 is now free
) else (
    echo ✅ Port 5000 is available
)

echo �🚀 Starting the application server...
echo 📍 Server will be available at: http://localhost:5000
echo 🛑 Press Ctrl+C to stop the server
echo.
echo 📝 Test the checkout with:
echo    - Card: 4242 4242 4242 4242
echo    - CVC: 123
echo    - Expiry: 12/26
echo.
echo ⚡ STRIPE FIX APPLIED: Real Stripe sessions instead of mock sessions
echo 🔧 SYNTAX ERROR FIXED: Removed duplicate route imports
echo 🔐 JWT AUTHENTICATION: Proper token validation for payments
echo 📊 CART STRUCTURE: Supports both legacy and new formats
echo.

echo Starting Node.js server...
node server.js
if %errorlevel% neq 0 (
    echo.
    echo ❌ Server failed to start! Check the error message above.
    echo.
    echo 💡 Common solutions:
    echo    - Make sure MongoDB is running
    echo    - Check if port 5000 is already in use
    echo    - Verify all required files exist
    echo.
    pause
)
