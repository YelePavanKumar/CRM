@echo off
echo ============================================
echo   PostgreSQL Database Setup
echo ============================================
echo.

REM Check if .env file exists
if exist .env (
    echo Loading database credentials from .env file...
    for /f "tokens=1,2 delims==" %%a in (.env) do (
        if "%%a"=="DB_HOST" set DB_HOST=%%b
        if "%%a"=="DB_USER" set DB_USER=%%b
        if "%%a"=="DB_PASSWORD" set DB_PASSWORD=%%b
        if "%%a"=="DB_NAME" set DB_NAME=%%b
        if "%%a"=="DB_PORT" set DB_PORT=%%b
    )
) else (
    echo .env file not found. Using defaults.
    set DB_HOST=localhost
    set DB_USER=postgres
    set DB_PASSWORD=postgres
    set DB_NAME=crm
    set DB_PORT=5432
)

echo.
echo Database Configuration:
echo   Host: %DB_HOST%
echo   Port: %DB_PORT%
echo   User: %DB_USER%
echo   Database: %DB_NAME%
echo.

REM Check if psql is available
where psql >nul 2>&1
if %errorlevel% neq 0 (
    echo psql command not found in PATH.
    echo.
    echo Please use one of these methods:
    echo.
    echo Method 1: Use Node.js script (recommended)
    echo   node setup-database-interactive.js
    echo.
    echo Method 2: Use psql directly (if PostgreSQL is installed)
    echo   1. Add PostgreSQL bin directory to your PATH, or
    echo   2. Run: "C:\Program Files\PostgreSQL\XX\bin\psql.exe" -U postgres -f "crm database postgresql.sql"
    echo.
    echo Method 3: Use pgAdmin or another PostgreSQL client
    echo   1. Open pgAdmin
    echo   2. Connect to your PostgreSQL server
    echo   3. Create database 'crm' if it doesn't exist
    echo   4. Right-click on 'crm' database -^> Query Tool
    echo   5. Open and execute "crm database postgresql.sql"
    echo.
    pause
    exit /b 1
)

echo Creating database and importing schema...
echo.

REM Create database
psql -h %DB_HOST% -p %DB_PORT% -U %DB_USER% -d postgres -c "CREATE DATABASE %DB_NAME%;" 2>nul
if %errorlevel% equ 0 (
    echo Database '%DB_NAME%' created successfully.
) else (
    echo Database '%DB_NAME%' may already exist or there was an error.
)

echo.
echo Importing schema from "crm database postgresql.sql"...
echo You will be prompted for the PostgreSQL password.
echo.

psql -h %DB_HOST% -p %DB_PORT% -U %DB_USER% -d %DB_NAME% -f "crm database postgresql.sql"

if %errorlevel% equ 0 (
    echo.
    echo ============================================
    echo   Database setup completed successfully!
    echo ============================================
) else (
    echo.
    echo ============================================
    echo   Database setup failed!
    echo ============================================
    echo Please check the error messages above.
)

echo.
pause



