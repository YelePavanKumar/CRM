# PostgreSQL Migration Guide

This document outlines the changes made to migrate from MySQL to PostgreSQL.

## Key Changes

### 1. Database Driver
- **Before**: `mysql2/promise`
- **After**: `pg` (node-postgres)

### 2. Connection Pattern
- **Before (MySQL)**:
  ```typescript
  const connection = await pool.getConnection();
  const [rows] = await connection.execute(query, params);
  connection.release();
  ```
- **After (PostgreSQL)**:
  ```typescript
  const result = await pool.query(query, params);
  const rows = result.rows;
  ```

### 3. Query Parameters
- **Before (MySQL)**: `?` placeholders
  ```sql
  SELECT * FROM table WHERE id = ? AND name = ?
  ```
- **After (PostgreSQL)**: `$1, $2, ...` placeholders
  ```sql
  SELECT * FROM table WHERE id = $1 AND name = $2
  ```

### 4. Date Formatting
- **Before (MySQL)**: `DATE_FORMAT(date, '%Y-%m-%d')`
- **After (PostgreSQL)**: `TO_CHAR(date, 'YYYY-MM-DD')`

### 5. Insert ID Retrieval
- **Before (MySQL)**: `result.insertId`
- **After (PostgreSQL)**: Use `RETURNING` clause
  ```sql
  INSERT INTO table (col1, col2) VALUES ($1, $2) RETURNING id
  ```
  Then access: `result.rows[0].id`

### 6. Type Imports
- **Remove**: `import { RowDataPacket } from 'mysql2';`
- **Not needed**: PostgreSQL returns plain objects

### 7. LIKE Patterns
- Both MySQL and PostgreSQL use `LIKE` with `%` wildcards, so no change needed
- However, parameterized queries use `$1` instead of `?`

### 8. Boolean Values
- **Before (MySQL)**: `tinyint(1)` with `0`/`1`
- **After (PostgreSQL)**: `BOOLEAN` with `TRUE`/`FALSE`
- In queries, use `true`/`false` instead of `0`/`1`

### 9. AUTO_INCREMENT
- **Before (MySQL)**: `AUTO_INCREMENT`
- **After (PostgreSQL)**: `SERIAL` or `BIGSERIAL`

### 10. ON UPDATE CURRENT_TIMESTAMP
- **Before (MySQL)**: Column definition with `ON UPDATE CURRENT_TIMESTAMP`
- **After (PostgreSQL)**: Use triggers (see SQL file for trigger functions)

## Files Updated

### Core Files
- ✅ `package.json` - Replaced `mysql2` with `pg`
- ✅ `app/lib/db.js` - Updated to use PostgreSQL Pool
- ✅ `crm database postgresql.sql` - Complete PostgreSQL schema

### API Routes Updated
- ✅ `app/api/enquiry/organization_dropdown/route.ts`
- ✅ `app/api/enquiry/branch_dropdown/route.ts`
- ✅ `app/api/organization/list/route.ts`
- ✅ `app/api/organization/add/route.ts`
- ✅ `app/api/organization/edit/[id]/route.ts`
- ✅ `app/api/organization/branch/list/route.ts`

### Files Still Needing Updates
All other API routes that use:
- `pool.getConnection()` → Replace with `pool.query()`
- `connection.execute()` → Replace with `pool.query()`
- `[rows]` destructuring → Use `result.rows`
- `?` placeholders → Replace with `$1, $2, etc.`
- `DATE_FORMAT()` → Replace with `TO_CHAR()`
- `RowDataPacket` imports → Remove

## Environment Variables

Update your `.env` file:
```env
DB_HOST=localhost
DB_USER=postgres
DB_PASSWORD=your_postgres_password
DB_NAME=crm
DB_PORT=5432
```

## Database Setup

1. Create PostgreSQL database:
   ```sql
   CREATE DATABASE crm;
   ```

2. Run the PostgreSQL schema:
   ```bash
   psql -U postgres -d crm -f "crm database postgresql.sql"
   ```

## Testing Checklist

- [ ] Install dependencies: `npm install`
- [ ] Update `.env` with PostgreSQL credentials
- [ ] Create PostgreSQL database
- [ ] Import schema from `crm database postgresql.sql`
- [ ] Test database connection
- [ ] Test API endpoints
- [ ] Verify date formatting works correctly
- [ ] Check boolean values are handled correctly
- [ ] Test INSERT operations with RETURNING clause
- [ ] Verify triggers work for auto-updating timestamps

## Common Issues

### Issue: "relation does not exist"
- **Solution**: Make sure you've run the PostgreSQL schema file

### Issue: "syntax error at or near '$1'"
- **Solution**: Check that you're using `$1, $2, ...` instead of `?`

### Issue: "column does not exist"
- **Solution**: PostgreSQL is case-sensitive for unquoted identifiers. Use lowercase column names or quote them.

### Issue: Date formatting returns null
- **Solution**: Use `TO_CHAR(date_column, 'YYYY-MM-DD')` instead of `DATE_FORMAT()`



