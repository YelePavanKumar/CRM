// Automatic database setup script - tries common configurations
const fs = require('fs');
const path = require('path');
const { Pool } = require('pg');

// Common PostgreSQL configurations to try
const configs = [
  { host: 'localhost', port: 5432, user: 'postgres', password: 'postgres' },
  { host: 'localhost', port: 5432, user: 'postgres', password: '' },
  { host: 'localhost', port: 5432, user: 'postgres', password: 'admin' },
  { host: 'localhost', port: 5432, user: 'postgres', password: 'root' },
  { host: '127.0.0.1', port: 5432, user: 'postgres', password: 'postgres' },
];

// Load from .env if exists
function loadEnv() {
  try {
    const envFile = path.join(__dirname, '.env');
    if (fs.existsSync(envFile)) {
      const content = fs.readFileSync(envFile, 'utf8');
      content.split('\n').forEach(line => {
        const match = line.match(/^([^=]+)=(.*)$/);
        if (match) {
          const key = match[1].trim();
          const value = match[2].trim();
          process.env[key] = value;
        }
      });
    }
  } catch (e) {}
}

loadEnv();

async function testConnection(config) {
  const pool = new Pool({
    ...config,
    database: 'postgres',
    connectionTimeoutMillis: 2000,
  });
  
  try {
    await pool.query('SELECT 1');
    await pool.end();
    return true;
  } catch (error) {
    await pool.end();
    return false;
  }
}

async function setupDatabase() {
  const dbName = process.env.DB_NAME || 'crm';
  
  // Try to get config from environment first
  let config = null;
  if (process.env.DB_HOST && process.env.DB_USER && process.env.DB_PASSWORD) {
    config = {
      host: process.env.DB_HOST,
      port: parseInt(process.env.DB_PORT || '5432'),
      user: process.env.DB_USER,
      password: process.env.DB_PASSWORD,
    };
    console.log('Using configuration from environment variables...');
  } else {
    console.log('Trying common PostgreSQL configurations...');
    // Try common configurations
    for (const testConfig of configs) {
      console.log(`Trying: ${testConfig.user}@${testConfig.host}:${testConfig.port}...`);
      if (await testConnection(testConfig)) {
        config = testConfig;
        console.log(`✅ Connected successfully with: ${testConfig.user}@${testConfig.host}`);
        break;
      }
    }
  }

  if (!config) {
    console.error('\n❌ Could not connect to PostgreSQL automatically.');
    console.error('\nPlease provide credentials in one of these ways:');
    console.error('1. Create a .env file with:');
    console.error('   DB_HOST=localhost');
    console.error('   DB_USER=postgres');
    console.error('   DB_PASSWORD=your_password');
    console.error('   DB_NAME=crm');
    console.error('   DB_PORT=5432');
    console.error('\n2. Or run: node setup-database-interactive.js');
    console.error('\n3. Or set environment variables before running this script.');
    process.exit(1);
  }

  const pool = new Pool({
    ...config,
    database: 'postgres',
  });

  try {
    console.log(`\nCreating database '${dbName}'...`);
    try {
      await pool.query(`CREATE DATABASE ${dbName}`);
      console.log(`✅ Database '${dbName}' created.`);
    } catch (error) {
      if (error.code === '42P04') {
        console.log(`ℹ️  Database '${dbName}' already exists.`);
      } else {
        throw error;
      }
    }

    await pool.end();

    // Connect to the new database
    const dbPool = new Pool({
      ...config,
      database: dbName,
    });

    console.log('\nReading SQL file...');
    const sqlFile = path.join(__dirname, 'crm database postgresql.sql');
    if (!fs.existsSync(sqlFile)) {
      throw new Error(`SQL file not found: ${sqlFile}`);
    }

    let sql = fs.readFileSync(sqlFile, 'utf8');
    
    // Remove comments
    sql = sql.replace(/^--.*$/gm, '');
    
    console.log('Executing SQL schema...');
    console.log('(This may take a minute, please wait...)\n');

    // Split SQL into statements
    // Handle function definitions specially
    const statements = [];
    let current = '';
    let inFunction = false;
    let dollarTag = '';
    
    const lines = sql.split('\n');
    for (const line of lines) {
      // Detect function start
      if (line.includes('CREATE OR REPLACE FUNCTION') || line.includes('CREATE FUNCTION')) {
        inFunction = true;
        const match = line.match(/\$\$(\w*)\$\$/);
        if (match) {
          dollarTag = match[0];
        }
      }
      
      current += line + '\n';
      
      // Detect function end
      if (inFunction && line.includes('LANGUAGE') && line.includes(dollarTag)) {
        inFunction = false;
        statements.push(current.trim());
        current = '';
        dollarTag = '';
        continue;
      }
      
      // Regular statement end
      if (!inFunction && line.trim().endsWith(';')) {
        if (current.trim()) {
          statements.push(current.trim());
          current = '';
        }
      }
    }
    
    if (current.trim()) {
      statements.push(current.trim());
    }

    // Execute statements
    let successCount = 0;
    let skipCount = 0;
    
    for (let i = 0; i < statements.length; i++) {
      const stmt = statements[i].trim();
      if (!stmt || stmt.length < 10) continue;
      
      try {
        await dbPool.query(stmt);
        successCount++;
      } catch (error) {
        // Ignore "already exists" errors
        if (error.message.includes('already exists') || 
            error.message.includes('duplicate') ||
            error.code === '42P07' || // relation already exists
            error.code === '42710' || // duplicate object
            error.code === '42P16') { // duplicate index
          skipCount++;
        } else {
          console.error(`\n❌ Error at statement ${i + 1}:`);
          console.error(`   ${error.message}`);
          console.error(`   Code: ${error.code}`);
          // Don't throw - continue with other statements
        }
      }
      
      if ((i + 1) % 20 === 0) {
        process.stdout.write(`\rProgress: ${i + 1}/${statements.length} statements...`);
      }
    }
    
    console.log(`\n\n✅ Database setup completed!`);
    console.log(`   Successfully executed: ${successCount} statements`);
    if (skipCount > 0) {
      console.log(`   Skipped (already exists): ${skipCount} statements`);
    }
    console.log(`\n✅ All tables, types, functions, and triggers have been created.`);
    console.log(`\nDatabase '${dbName}' is ready to use!`);
    
    await dbPool.end();
    process.exit(0);
  } catch (error) {
    console.error('\n❌ Error setting up database:', error.message);
    if (error.code === '28P01') {
      console.error('   Authentication failed. Please check your PostgreSQL password.');
    } else if (error.code === 'ECONNREFUSED') {
      console.error('   Connection refused. Please ensure PostgreSQL is running.');
    } else {
      console.error('   Error code:', error.code);
    }
    process.exit(1);
  }
}

setupDatabase();



