@echo off
REM ============================================
REM CRM Application - Development Server
REM ============================================
echo.
echo ============================================
echo   Starting CRM Development Server
echo ============================================
echo.

REM Check if Node.js is installed
where node >nul 2>&1
if %errorlevel% neq 0 (
    echo ERROR: Node.js is not installed or not in PATH!
    echo Please run setup.bat first or install Node.js from https://nodejs.org/
    echo.
    pause
    exit /b 1
)

REM Check if node_modules exists
if not exist "node_modules" (
    echo node_modules folder not found!
    echo Running setup first...
    echo.
    call setup.bat
    if %errorlevel% neq 0 (
        echo.
        echo Setup failed. Please fix the errors and try again.
        pause
        exit /b 1
    )
)

REM Check if .env file exists
if not exist ".env" (
    echo.
    echo WARNING: .env file not found!
    echo The application will use default database settings.
    echo You can create a .env file with your database configuration.
    echo.
    timeout /t 3 >nul
)

echo Starting development server...
echo Server will be available at: http://localhost:3000
echo Press Ctrl+C to stop the server
echo.
echo ============================================
echo.

REM Run the development server
call npm run dev

