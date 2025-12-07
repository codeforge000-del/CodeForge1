# ZenixAI Backend Server - Troubleshooting Guide

## Common Issues and Solutions

### 1. Server Won't Start (Connection Refused Error)

**Symptoms:**
- Frontend shows "net::ERR_CONNECTION_REFUSED" errors
- Server fails to start with error messages

**Solutions:**
1. Check if Node.js is installed:
   ```
   node --version
   ```
   If not installed, download from https://nodejs.org/

2. Check if port 5000 is already in use:
   ```
   netstat -ano | findstr :5000
   ```
   If port is in use, either:
   - Stop the other service using port 5000
   - Change the PORT in .env file to another value (e.g., 5001)

3. Run the server using the provided batch file:
   ```
   start.bat
   ```

### 2. Module Not Found Errors

**Symptoms:**
- Server crashes with "Error: Cannot find module 'xxx'"

**Solutions:**
1. Install all dependencies:
   ```
   npm install
   ```

2. If specific module is still missing, install it directly:
   ```
   npm install module-name
   ```

### 3. Database Connection Issues

**Symptoms:**
- Server starts but crashes when trying to access database
- Error messages about database connection

**Solutions:**
1. Check if PostgreSQL is running
2. Verify database credentials in .env file
3. For testing without a database, the server has been configured to use mock data

### 4. API 404 Errors

**Symptoms:**
- Server is running but API endpoints return 404 errors

**Solutions:**
1. Check the server console for route loading errors
2. Verify the correct URL is being used (should include /api prefix)
3. Check if the specific route file exists in the routes directory

### 5. CORS Errors

**Symptoms:**
- Browser console shows CORS errors
- Frontend can't connect to backend

**Solutions:**
1. The server is configured with CORS, but if you're still having issues, check:
   - That the frontend URL is allowed
   - That preflight requests are being handled correctly

## Getting Help

If you're still experiencing issues after trying these solutions:

1. Check the server console for detailed error messages
2. Look at the browser's developer console for additional error details
3. Make sure both frontend and backend are running simultaneously
4. Try restarting both services

## Quick Start Commands

```bash
# Install dependencies
npm install

# Start the server
npm run dev

# Or use the provided batch file
start.bat
```

## Environment Variables

Make sure your .env file contains:
```
PORT=5000
DB_USER=your_db_user
DB_HOST=localhost
DB_NAME=zenixai
DB_PASSWORD=your_db_password
DB_PORT=5432
```
