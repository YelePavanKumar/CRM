// Verify PostgreSQL connection with the provided credentials
const { Pool } = require('pg');

const pool = new Pool({
  host: process.env.DB_HOST || 'localhost',
  user: process.env.DB_USER || 'postgres',
  password: process.env.DB_PASSWORD || 'postgres',
  database: process.env.DB_NAME || 'crm',
  port: parseInt(process.env.DB_PORT || '5432'),
});

async function verifyConnection() {
  try {
    console.log('Testing PostgreSQL connection...');
    console.log(`Host: ${pool.options.host}`);
    console.log(`User: ${pool.options.user}`);
    console.log(`Database: ${pool.options.database}`);
    console.log(`Port: ${pool.options.port}\n`);
    
    const result = await pool.query('SELECT version(), current_database(), current_user');
    
    console.log('✅ Connection successful!');
    console.log(`\nPostgreSQL Version: ${result.rows[0].version.split(',')[0]}`);
    console.log(`Current Database: ${result.rows[0].current_database}`);
    console.log(`Current User: ${result.rows[0].current_user}`);
    
    // Check if tables exist
    const tablesResult = await pool.query(`
      SELECT table_name 
      FROM information_schema.tables 
      WHERE table_schema = 'public' 
      AND table_type = 'BASE TABLE'
      ORDER BY table_name
    `);
    
    console.log(`\n📊 Found ${tablesResult.rows.length} tables in the database:`);
    tablesResult.rows.forEach((row, index) => {
      console.log(`   ${index + 1}. ${row.table_name}`);
    });
    
    await pool.end();
    console.log('\n✅ Database connection verified and ready to use!');
    process.exit(0);
  } catch (error) {
    console.error('\n❌ Connection failed:', error.message);
    if (error.code === '28P01') {
      console.error('   Authentication failed. Please check your username and password.');
    } else if (error.code === '3D000') {
      console.error('   Database does not exist. Please create it first.');
    } else if (error.code === 'ECONNREFUSED') {
      console.error('   Connection refused. Please ensure PostgreSQL is running.');
    }
    await pool.end();
    process.exit(1);
  }
}

verifyConnection();

