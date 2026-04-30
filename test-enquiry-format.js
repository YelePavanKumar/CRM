const { Pool } = require('pg');
const fs = require('fs');
const path = require('path');

// Manually parse .env.local
const envPath = path.join(__dirname, '.env.local');
const envConfig = fs.readFileSync(envPath, 'utf8')
  .split('\n')
  .reduce((acc, line) => {
    const [key, ...valueParts] = line.split('=');
    if (key && valueParts.length > 0) {
      acc[key.trim()] = valueParts.join('=').trim();
    }
    return acc;
  }, {});

const pool = new Pool({
  host: envConfig.DB_HOST || 'localhost',
  user: envConfig.DB_USER,
  password: envConfig.DB_PASSWORD,
  database: envConfig.DB_NAME,
  port: parseInt(envConfig.DB_PORT || '5432'),
});

async function test() {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    
    // Insert a dummy enquiry
    const res = await client.query(`
      INSERT INTO crm_enquiry (enquiry_name, enquiry_created_on)
      VALUES ('Test Format Enquiry', '2026-04-15')
      RETURNING enquiry_number
    `);
    
    console.log('Generated Enquiry Number:', res.rows[0].enquiry_number);
    
    // Also test for January (different financial year)
    const res2 = await client.query(`
      INSERT INTO crm_enquiry (enquiry_name, enquiry_created_on)
      VALUES ('Test Format Enquiry 2', '2027-01-15')
      RETURNING enquiry_number
    `);
    console.log('Generated Enquiry Number (Jan 2027):', res2.rows[0].enquiry_number);

    await client.query('ROLLBACK');
  } catch (err) {
    console.error('Test failed:', err);
    await client.query('ROLLBACK');
  } finally {
    client.release();
    await pool.end();
  }
}

test();
