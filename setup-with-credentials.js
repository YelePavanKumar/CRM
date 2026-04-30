// Setup database with user-provided credentials
const fs = require('fs');
const path = require('path');
const { Pool } = require('pg');

// Credentials provided by user
const credentials = {
  host: 'localhost',
  user: 'root',
  password: 'root',
  database: 'crm',
  port: 5432,
};

// Also try with 'postgres' user in case that's what they meant
const altCredentials = {
  host: 'localhost',
  user: 'postgres',
  password: 'root',
  database: 'crm',
  port: 5432,
};

async function testAndSetup(config, configName) {
  const pool = new Pool({
    ...config,
    database: 'postgres', // Connect to default database first
    connectionTimeoutMillis: 3000,
  });

  try {
    console.log(`\nTrying ${configName}...`);
    await pool.query('SELECT 1');
    console.log(`✅ Connected successfully with ${configName}!`);
    
    // Create database
    try {
      await pool.query(`CREATE DATABASE ${config.database}`);
      console.log(`✅ Database '${config.database}' created.`);
    } catch (error) {
      if (error.code === '42P04') {
        console.log(`ℹ️  Database '${config.database}' already exists.`);
      } else {
        throw error;
      }
    }

    await pool.end();

    // Connect to the target database
    const dbPool = new Pool(config);

    console.log('\nReading SQL file...');
    const sqlFile = path.join(__dirname, 'crm database postgresql.sql');
    if (!fs.existsSync(sqlFile)) {
      throw new Error(`SQL file not found: ${sqlFile}`);
    }

    let sql = fs.readFileSync(sqlFile, 'utf8');
    sql = sql.replace(/^--.*$/gm, '');

    console.log('Executing SQL schema...\n');

    // Execute SQL - PostgreSQL can handle the full file
    try {
      await dbPool.query(sql);
      console.log('✅ Schema imported successfully!');
    } catch (error) {
      // If bulk fails, try statement by statement
      console.log('Bulk import had some issues, trying statement by statement...');
      const statements = sql.split(';').filter(s => s.trim().length > 10);
      
      let success = 0;
      for (let i = 0; i < statements.length; i++) {
        const stmt = statements[i].trim() + ';';
        try {
          await dbPool.query(stmt);
          success++;
        } catch (err) {
          if (!err.message.includes('already exists') && 
              !err.message.includes('duplicate') &&
              err.code !== '42P07' && 
              err.code !== '42710' &&
              err.code !== '42P16') {
            console.error(`Error at statement ${i + 1}: ${err.message}`);
          }
        }
      }
      console.log(`✅ Executed ${success} statements successfully.`);
    }

    // Verify tables were created
    const tablesResult = await dbPool.query(`
      SELECT COUNT(*) as count 
      FROM information_schema.tables 
      WHERE table_schema = 'public' 
      AND table_type = 'BASE TABLE'
    `);
    
    console.log(`\n✅ Database setup complete!`);
    console.log(`   Tables created: ${tablesResult.rows[0].count}`);
    console.log(`\n📝 Your .env file should contain:`);
    console.log(`   DB_HOST=${config.host}`);
    console.log(`   DB_USER=${config.user}`);
    console.log(`   DB_PASSWORD=${config.password}`);
    console.log(`   DB_NAME=${config.database}`);
    console.log(`   DB_PORT=${config.port}`);

    await dbPool.end();
    return true;
  } catch (error) {
    await pool.end().catch(() => {});
    if (error.code === '28P01') {
      console.log(`❌ Authentication failed for ${configName}.`);
      return false;
    }
    throw error;
  }
}

async function main() {
  console.log('=== PostgreSQL Database Setup ===');
  console.log('Using provided credentials:');
  console.log(`  User: ${credentials.user}`);
  console.log(`  Password: ${credentials.password}`);
  console.log(`  Database: ${credentials.database}`);
  
  // Try with 'root' user first
  let success = await testAndSetup(credentials, 'root user');
  
  // If that fails, try with 'postgres' user
  if (!success) {
    console.log('\n⚠️  Connection with "root" user failed.');
    console.log('Trying with "postgres" user (common PostgreSQL default)...');
    success = await testAndSetup(altCredentials, 'postgres user');
  }

  if (!success) {
    console.error('\n❌ Could not connect to PostgreSQL.');
    console.error('\nPlease verify:');
    console.error('1. PostgreSQL is running');
    console.error('2. User "root" exists in PostgreSQL (or use "postgres")');
    console.error('3. Password is correct');
    console.error('4. PostgreSQL is accessible on localhost:5432');
    console.error('\nTo create a user in PostgreSQL, run:');
    console.error('  CREATE USER root WITH PASSWORD \'root\';');
    console.error('  ALTER USER root WITH SUPERUSER;');
    process.exit(1);
  }

  process.exit(0);
}

main();



