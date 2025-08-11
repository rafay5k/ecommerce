@echo off
echo.
echo 🧹 CLEANING UP UNWANTED FILES...
echo.

REM Create a backup timestamp
set timestamp=%date:~-4,4%%date:~-10,2%%date:~-7,2%_%time:~0,2%%time:~3,2%%time:~6,2%
set timestamp=%timestamp: =0%

echo 📋 Starting cleanup process...
echo    Timestamp: %timestamp%
echo.

echo 📋 Removing test files...
for %%f in (test-*.js test-*.html test-*.ps1 test-*.md) do (
    if exist "%%f" (
        del /f /q "%%f" && echo    Deleted: %%f
    )
)

echo 📋 Removing duplicate server files...
for %%f in (server-clean.js minimal-server.js frontend-server.js) do (
    if exist "%%f" (
        del /f /q "%%f" && echo    Deleted: %%f
    )
)

echo 📋 Removing utility scripts...
for %%f in (fix-cart.js create-admin.js update-new-arrival.js verify-setup.js verify.js validate-fix.js) do (
    if exist "%%f" (
        del /f /q "%%f" && echo    Deleted: %%f
    )
)

for %%f in (migrate-*.js) do (
    if exist "%%f" (
        del /f /q "%%f" && echo    Deleted: %%f
    )
)

echo 📋 Removing duplicate HTML files...
for %%f in (debug-login.html cancel.html sessions.html transactions.html login.html admin.html success.html) do (
    if exist "%%f" (
        del /f /q "%%f" && echo    Deleted: %%f
    )
)

echo 📋 Removing duplicate startup scripts...
for %%f in (debug-checkout.bat diagnose.bat kill-port-5000.bat setup.bat simple-start.bat) do (
    if exist "%%f" (
        del /f /q "%%f" && echo    Deleted: %%f
    )
)

for %%f in (start-minimal.ps1 start-powershell.ps1 start-server.bat start-test.ps1 start.ps1) do (
    if exist "%%f" (
        del /f /q "%%f" && echo    Deleted: %%f
    )
)

echo 📋 Removing Postman files...
for %%f in (*.postman_collection.json *.postman_environment.json) do (
    if exist "%%f" (
        del /f /q "%%f" && echo    Deleted: %%f
    )
)

echo 📋 Removing excessive documentation...
for %%f in (ADMIN_README.md IMPLEMENTATION_COMPLETE.md IMPLEMENTATION_COMPLETE_VERIFIED.md PORT_5000_SOLUTIONS.md SETUP_INSTRUCTIONS.md STRIPE_CHECKOUT_FIX_COMPLETE.md STRIPE_FIX_TESTING.md test-stripe-integration.md TRANSACTION_METADATA_README.md TROUBLESHOOTING.md USER_AUTH_README.md) do (
    if exist "%%f" (
        del /f /q "%%f" && echo    Deleted: %%f
    )
)

echo 📋 Removing example files...
if exist ".env.example" (
    del /f /q ".env.example" && echo    Deleted: .env.example
)

echo.
echo ✅ Cleanup completed! 
echo.
echo 📁 Essential files kept:
echo    ✅ server.js (main server)
echo    ✅ index.html (main frontend)
echo    ✅ start.bat (startup script)
echo    ✅ package.json (dependencies)
echo    ✅ .env (environment variables)
echo    ✅ README.md (main documentation)
echo    ✅ All models/, routes/, config/, assets/ folders
echo.
echo 📂 Current directory contents:
dir /B | findstr /V /C:"node_modules" | findstr /V /C:"cleanup.bat"
echo.
echo 🎯 Your project is now clean and ready to use!
echo    Run: start.bat to test the application
echo.
pause
