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

const sql = `
CREATE OR REPLACE FUNCTION generate_enquiry_number()
RETURNS TRIGGER AS $$
DECLARE
  next_seq INT := 1;
  fy_start INT;
  fy_end INT;
  fy_text TEXT;
  current_date_val TIMESTAMP;
BEGIN
  current_date_val := COALESCE(NEW.enquiry_created_on, NOW());
  
  -- Financial Year Logic (Starts April 1st)
  IF EXTRACT(MONTH FROM current_date_val) >= 4 THEN
    fy_start := EXTRACT(YEAR FROM current_date_val);
  ELSE
    fy_start := EXTRACT(YEAR FROM current_date_val) - 1;
  END IF;
  fy_end := (fy_start + 1) % 100;
  fy_text := fy_start || '-' || LPAD(fy_end::TEXT, 2, '0');
  
  -- Get max sequence for the current financial year
  -- Note: split_part index is 3 because prefix is 'EQ/'
  SELECT COALESCE(
    MAX(
      CAST(
        SPLIT_PART(enquiry_number, '/', 3) AS INTEGER
      )
    ), 0
  ) + 1
  INTO next_seq
  FROM crm_enquiry
  WHERE enquiry_number LIKE 'EQ/' || fy_text || '/%';
  
  -- Construct the enquiry number
  NEW.enquiry_number := 'EQ/' || fy_text || '/' || next_seq;
  
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;
`;

async function run() {
  try {
    console.log('Connecting to database...');
    await pool.query(sql);
    console.log('Function successfully updated in the database.');
  } catch (err) {
    console.error('Error updating function:', err);
  } finally {
    await pool.end();
  }
}

run();
