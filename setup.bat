@echo off
REM ============================================
REM CRM Application Setup Script
REM ============================================
echo.
echo ============================================
echo   CRM Application Setup
echo ============================================
echo.

REM Check if Node.js is installed
echo [1/4] Checking Node.js installation...
where node >nul 2>&1
if %errorlevel% neq 0 (
    echo.
    echo ERROR: Node.js is not installed or not in PATH!
    echo Please install Node.js from https://nodejs.org/
    echo Minimum version required: Node.js 18.x or higher
    echo.
    pause
    exit /b 1
)

REM Display Node.js version
for /f "tokens=*" %%i in ('node --version') do set NODE_VERSION=%%i
echo Node.js version: %NODE_VERSION%
echo.

REM Check if npm is installed
echo [2/4] Checking npm installation...
where npm >nul 2>&1
if %errorlevel% neq 0 (
    echo.
    echo ERROR: npm is not installed or not in PATH!
    echo.
    pause
    exit /b 1
)

REM Display npm version
for /f "tokens=*" %%i in ('npm --version') do set NPM_VERSION=%%i
echo npm version: %NPM_VERSION%
echo.

REM Check if node_modules exists
if exist "node_modules" (
    echo [3/4] node_modules folder found.
    echo.
    set /p REINSTALL="Do you want to reinstall dependencies? (y/n): "
    if /i "%REINSTALL%"=="y" (
        echo Removing existing node_modules...
        rmdir /s /q node_modules 2>nul
        echo Removing package-lock.json...
        del package-lock.json 2>nul
        echo.
    ) else (
        echo Skipping dependency installation.
        goto :check_env
    )
) else (
    echo [3/4] node_modules folder not found.
)

REM Install dependencies
echo Installing dependencies...
echo This may take a few minutes...
echo.
call npm install
if %errorlevel% neq 0 (
    echo.
    echo ERROR: Failed to install dependencies!
    echo Please check your internet connection and try again.
    echo.
    pause
    exit /b 1
)

echo.
echo Dependencies installed successfully!
echo.

:check_env
REM Check for .env file
echo [4/4] Checking environment configuration...
if not exist ".env" (
    echo.
    echo WARNING: .env file not found!
    echo.
    echo The application requires the following environment variables:
    echo   - DB_HOST (default: localhost)
    echo   - DB_USER (default: postgres)
    echo   - DB_PASSWORD (default: postgres)
    echo   - DB_NAME (default: crm)
    echo   - DB_PORT (default: 5432)
    echo.
    set /p CREATE_ENV="Do you want to create a .env file now? (y/n): "
    if /i "%CREATE_ENV%"=="y" (
        echo.
        set /p DB_HOST="Enter DB_HOST [localhost]: "
        if "%DB_HOST%"=="" set DB_HOST=localhost
        set /p DB_USER="Enter DB_USER [postgres]: "
        if "%DB_USER%"=="" set DB_USER=postgres
        set /p DB_PASSWORD="Enter DB_PASSWORD [postgres]: "
        if "%DB_PASSWORD%"=="" set DB_PASSWORD=postgres
        set /p DB_NAME="Enter DB_NAME [crm]: "
        if "%DB_NAME%"=="" set DB_NAME=crm
        set /p DB_PORT="Enter DB_PORT [5432]: "
        if "%DB_PORT%"=="" set DB_PORT=5432
        
        (
            echo DB_HOST=%DB_HOST%
            echo DB_USER=%DB_USER%
            echo DB_PASSWORD=%DB_PASSWORD%
            echo DB_NAME=%DB_NAME%
            echo DB_PORT=%DB_PORT%
        ) > .env
        
        echo.
        echo .env file created successfully!
    ) else (
        echo.
        echo You can create a .env file manually with the required variables.
    )
) else (
    echo .env file found.
)

echo.
echo ============================================
echo   Setup completed successfully!
echo ============================================
echo.
echo Next steps:
echo   1. Make sure your PostgreSQL database is running
echo   2. Create the database: CREATE DATABASE crm;
echo   3. Import the database schema from "crm database postgresql.sql"
echo   4. Run 'run-dev.bat' to start the development server
echo   5. Open http://localhost:3000 in your browser
echo.
pause

