// Interactive script to setup PostgreSQL database
const readline = require('readline');
const fs = require('fs');
const path = require('path');
const { Pool } = require('pg');

const rl = readline.createInterface({
  input: process.stdin,
  output: process.stdout
});

function question(prompt) {
  return new Promise((resolve) => {
    rl.question(prompt, resolve);
  });
}

async function setupDatabase() {
  console.log('=== PostgreSQL Database Setup ===\n');
  
  // Get database credentials
  const host = await question('PostgreSQL Host [localhost]: ') || 'localhost';
  const port = await question('PostgreSQL Port [5432]: ') || '5432';
  const user = await question('PostgreSQL User [postgres]: ') || 'postgres';
  const password = await question('PostgreSQL Password: ');
  const dbName = await question('Database Name [crm]: ') || 'crm';

  if (!password) {
    console.error('❌ Password is required!');
    rl.close();
    process.exit(1);
  }

  const pool = new Pool({
    host: host,
    user: user,
    password: password,
    database: 'postgres', // Connect to default database first
    port: parseInt(port),
  });

  try {
    console.log('\nConnecting to PostgreSQL...');
    await pool.query('SELECT 1'); // Test connection
    console.log('✅ Connected successfully!');
    
    // Create database
    console.log(`\nCreating database '${dbName}' if it doesn't exist...`);
    try {
      await pool.query(`CREATE DATABASE ${dbName}`);
      console.log(`✅ Database '${dbName}' created successfully.`);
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
      host: host,
      user: user,
      password: password,
      database: dbName,
      port: parseInt(port),
    });

    console.log(`\nReading SQL file...`);
    const sqlFile = path.join(__dirname, 'crm database postgresql.sql');
    if (!fs.existsSync(sqlFile)) {
      throw new Error(`SQL file not found: ${sqlFile}`);
    }
    
    let sql = fs.readFileSync(sqlFile, 'utf8');
    sql = sql.replace(/^--.*$/gm, ''); // Remove comments

    console.log('Executing SQL schema (this may take a minute)...\n');
    
    // Execute the entire SQL file
    // PostgreSQL can handle the entire file if it's well-formed
    try {
      await dbPool.query(sql);
      console.log('✅ Database schema created successfully!');
      console.log('All tables, types, functions, and triggers have been created.\n');
    } catch (error) {
      // If bulk execution fails, try executing line by line
      console.log('Bulk execution failed, trying statement by statement...');
      const statements = sql.split(';').filter(s => s.trim().length > 0);
      
      for (let i = 0; i < statements.length; i++) {
        const stmt = statements[i].trim() + ';';
        if (stmt.length < 10) continue;
        
        try {
          await dbPool.query(stmt);
        } catch (err) {
          if (!err.message.includes('already exists') && 
              !err.message.includes('duplicate') &&
              err.code !== '42P07' && 
              err.code !== '42710') {
            console.error(`Error at statement ${i + 1}:`, err.message);
            throw err;
          }
        }
      }
      console.log('✅ Database schema created successfully!');
    }
    
    await dbPool.end();
    rl.close();
    process.exit(0);
  } catch (error) {
    console.error('\n❌ Error setting up database:', error.message);
    if (error.code === '28P01') {
      console.error('   Authentication failed. Please check your username and password.');
    } else if (error.code === 'ECONNREFUSED') {
      console.error('   Connection refused. Please ensure PostgreSQL is running.');
    } else {
      console.error('   Error details:', error);
    }
    rl.close();
    process.exit(1);
  }
}

setupDatabase();



