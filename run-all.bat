@echo off
REM ============================================
REM CRM Application - Complete Setup and Run
REM ============================================
echo.
echo ============================================
echo   CRM Application - Complete Setup and Run
echo ============================================
echo.
echo This script will:
echo   1. Check system requirements
echo   2. Install dependencies (if needed)
echo   3. Start the development server
echo.
pause

REM Run setup first
call setup.bat
if %errorlevel% neq 0 (
    echo.
    echo Setup failed. Please fix the errors and try again.
    pause
    exit /b 1
)

echo.
echo ============================================
echo   Starting Development Server
echo ============================================
echo.

REM Run development server
call run-dev.bat

