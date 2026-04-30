# CRM Application - Batch Files Guide

This directory contains batch files to easily set up and run the CRM application on Windows systems.

## Available Batch Files

### 1. `setup.bat`
**Purpose**: Initial setup and dependency installation

**What it does**:
- Checks if Node.js and npm are installed
- Installs all required npm packages
- Helps create `.env` file for database configuration
- Validates system requirements

**When to use**: 
- First time setup
- After cloning the repository
- When dependencies need to be reinstalled

**Usage**:
```batch
setup.bat
```

---

### 2. `run-dev.bat`
**Purpose**: Start the development server

**What it does**:
- Checks if dependencies are installed (runs setup if needed)
- Starts the Next.js development server
- Opens the app at `http://localhost:3000`

**When to use**: 
- Daily development work
- Testing changes
- Development mode with hot-reload

**Usage**:
```batch
run-dev.bat
```

---

### 3. `run-prod.bat`
**Purpose**: Build and run the production server

**What it does**:
- Builds the application for production
- Starts the production server
- Optimized for performance

**When to use**: 
- Testing production build
- Deploying to production
- Performance testing

**Usage**:
```batch
run-prod.bat
```

---

### 4. `run-all.bat`
**Purpose**: Complete setup and run in one go

**What it does**:
- Runs setup.bat first
- Then runs run-dev.bat
- All-in-one solution for first-time users

**When to use**: 
- First time setup and immediate run
- Quick start after cloning

**Usage**:
```batch
run-all.bat
```

---

## Quick Start Guide

### For First-Time Users:

1. **Extract/Clone the project** to your desired location
2. **Double-click `run-all.bat`** - This will:
   - Check system requirements
   - Install all dependencies
   - Start the development server
3. **Open your browser** and go to `http://localhost:3000`

### For Daily Use:

1. **Double-click `run-dev.bat`** to start the development server
2. The server will automatically reload when you make changes

---

## System Requirements

- **Node.js**: Version 18.x or higher
  - Download from: https://nodejs.org/
  - The setup script will check if it's installed

- **PostgreSQL Database**: 
  - PostgreSQL Server must be running
  - Database schema should be imported from `crm database postgresql.sql`
  - Database credentials can be configured in `.env` file

- **Windows**: Windows 7 or higher

---

## Environment Configuration

The application requires a `.env` file with database configuration:

```env
DB_HOST=localhost
DB_USER=postgres
DB_PASSWORD=your_password
DB_NAME=crm
DB_PORT=5432
```

**Note**: The setup script will help you create this file if it doesn't exist.

---

## Troubleshooting

### "Node.js is not installed" Error
- Install Node.js from https://nodejs.org/
- Make sure to add Node.js to your system PATH during installation
- Restart your command prompt after installation

### "Dependencies installation failed"
- Check your internet connection
- Try running `setup.bat` again
- If the issue persists, manually run: `npm install`

### "Database connection error"
- Make sure PostgreSQL server is running
- Verify database credentials in `.env` file
- Check if the database exists and schema is imported
- Verify PostgreSQL is accessible from your system
- Ensure the database was created: `CREATE DATABASE crm;`

### "Port 3000 already in use"
- Close any other applications using port 3000
- Or change the port in `package.json` scripts:
  ```json
  "dev": "next dev --turbopack -p 3001"
  ```

### "Build failed"
- Check for TypeScript errors
- Verify all dependencies are installed
- Check console for specific error messages
- Try deleting `.next` folder and rebuilding

---

## Manual Commands

If you prefer to run commands manually:

```batch
REM Setup
npm install

REM Development
npm run dev

REM Production Build
npm run build
npm start
```

---

## Notes

- The development server uses **Turbopack** for faster builds
- The server will automatically reload when you save changes
- Press `Ctrl+C` in the command window to stop the server
- All batch files are designed to be user-friendly with clear error messages

---

## Support

For issues or questions:
1. Check the error messages in the command window
2. Verify all system requirements are met
3. Check the main README.md for additional information
4. Review the troubleshooting section above

