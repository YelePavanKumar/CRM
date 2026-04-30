@echo off
REM ============================================
REM CRM Application - Production Server
REM ============================================
echo.
echo ============================================
echo   Building and Starting CRM Production Server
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

REM Check if .next folder exists (build folder)
if not exist ".next" (
    echo.
    echo Building the application for production...
    echo This may take a few minutes...
    echo.
    call npm run build
    if %errorlevel% neq 0 (
        echo.
        echo ERROR: Build failed!
        echo Please check the error messages above.
        echo.
        pause
        exit /b 1
    )
    echo.
    echo Build completed successfully!
    echo.
) else (
    set /p REBUILD="Build folder found. Do you want to rebuild? (y/n): "
    if /i "%REBUILD%"=="y" (
        echo.
        echo Rebuilding the application...
        echo.
        call npm run build
        if %errorlevel% neq 0 (
            echo.
            echo ERROR: Build failed!
            echo Please check the error messages above.
            echo.
            pause
            exit /b 1
        )
        echo.
        echo Build completed successfully!
        echo.
    )
)

echo Starting production server...
echo Server will be available at: http://localhost:3000
echo Press Ctrl+C to stop the server
echo.
echo ============================================
echo.

REM Run the production server
call npm start

