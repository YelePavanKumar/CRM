// Script to setup PostgreSQL database from SQL file
const fs = require('fs');
const path = require('path');
const { Pool } = require('pg');

// Load environment variables from .env file if it exists
function loadEnvFile() {
  try {
    const envFile = path.join(__dirname, '.env');
    if (fs.existsSync(envFile)) {
      const envContent = fs.readFileSync(envFile, 'utf8');
      envContent.split('\n').forEach(line => {
        const match = line.match(/^([^=]+)=(.*)$/);
        if (match) {
          const key = match[1].trim();
          const value = match[2].trim();
          if (!process.env[key]) {
            process.env[key] = value;
          }
        }
      });
    }
  } catch (error) {
    // Ignore errors loading .env file
  }
}

loadEnvFile();

async function setupDatabase() {
  const pool = new Pool({
    host: process.env.DB_HOST || 'localhost',
    user: process.env.DB_USER || 'postgres',
    password: process.env.DB_PASSWORD || 'postgres',
    database: 'postgres', // Connect to default database first
    port: parseInt(process.env.DB_PORT || '5432'),
  });

  try {
    console.log('Connecting to PostgreSQL...');
    
    // First, create the database if it doesn't exist
    const dbName = process.env.DB_NAME || 'crm';
    console.log(`Creating database '${dbName}' if it doesn't exist...`);
    
    try {
      await pool.query(`CREATE DATABASE ${dbName}`);
      console.log(`Database '${dbName}' created successfully.`);
    } catch (error) {
      if (error.code === '42P04') {
        console.log(`Database '${dbName}' already exists.`);
      } else {
        throw error;
      }
    }

    // Close connection to default database
    await pool.end();

    // Connect to the new database
    const dbPool = new Pool({
      host: process.env.DB_HOST || 'localhost',
      user: process.env.DB_USER || 'postgres',
      password: process.env.DB_PASSWORD || 'postgres',
      database: dbName,
      port: parseInt(process.env.DB_PORT || '5432'),
    });

    console.log(`Reading SQL file...`);
    const sqlFile = path.join(__dirname, 'crm database postgresql.sql');
    let sql = fs.readFileSync(sqlFile, 'utf8');

    // Remove comments that might cause issues
    sql = sql.replace(/^--.*$/gm, '');
    
    // Split by semicolons, but preserve function definitions
    // We need to handle functions and triggers specially
    const statements = [];
    let currentStatement = '';
    let inFunction = false;
    let dollarQuote = '';
    
    const lines = sql.split('\n');
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      
      // Check for function definition start
      if (line.includes('CREATE OR REPLACE FUNCTION') || line.includes('CREATE FUNCTION')) {
        inFunction = true;
        // Find the dollar quote delimiter
        const match = line.match(/\$\$(\w*)\$\$/);
        if (match) {
          dollarQuote = match[0];
        } else {
          // Look for $$ in subsequent lines
          for (let j = i; j < Math.min(i + 5, lines.length); j++) {
            if (lines[j].includes('$$')) {
              const m = lines[j].match(/\$\$(\w*)\$\$/);
              if (m) {
                dollarQuote = m[0];
                break;
              }
            }
          }
        }
      }
      
      currentStatement += line + '\n';
      
      // Check for function end
      if (inFunction && line.includes(dollarQuote) && line.includes('LANGUAGE')) {
        inFunction = false;
        statements.push(currentStatement.trim());
        currentStatement = '';
        dollarQuote = '';
        continue;
      }
      
      // Regular statement end (semicolon not in function)
      if (!inFunction && line.trim().endsWith(';')) {
        if (currentStatement.trim()) {
          statements.push(currentStatement.trim());
          currentStatement = '';
        }
      }
    }
    
    // Add any remaining statement
    if (currentStatement.trim()) {
      statements.push(currentStatement.trim());
    }

    console.log(`Executing ${statements.length} SQL statements...`);
    
    // Execute each statement
    for (let i = 0; i < statements.length; i++) {
      const statement = statements[i].trim();
      if (!statement || statement.length < 10) continue; // Skip empty statements
      
      try {
        await dbPool.query(statement);
        if ((i + 1) % 10 === 0) {
          console.log(`  Progress: ${i + 1}/${statements.length} statements executed...`);
        }
      } catch (error) {
        // Some errors are expected (like "already exists")
        if (!error.message.includes('already exists') && 
            !error.message.includes('duplicate') &&
            error.code !== '42P07' && // relation already exists
            error.code !== '42710') { // duplicate object
          console.error(`Error executing statement ${i + 1}:`, error.message);
          console.error(`Statement: ${statement.substring(0, 100)}...`);
          throw error;
        }
      }
    }
    
    console.log('✅ Database schema created successfully!');
    console.log('All tables, types, functions, and triggers have been created.');
    
    await dbPool.end();
    process.exit(0);
  } catch (error) {
    console.error('❌ Error setting up database:', error.message);
    console.error('Error details:', error);
    process.exit(1);
  }
}

setupDatabase();

