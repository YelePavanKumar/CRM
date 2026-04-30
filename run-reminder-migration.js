// run-reminder-migration.js
// Script to add reminder tracking columns to weekly tasks table

const { Pool } = require('pg');
const fs = require('fs');
const path = require('path');

// Simple env file parser
function loadEnv() {
  const envPath = path.join(__dirname, '.env.local');
  if (fs.existsSync(envPath)) {
    const content = fs.readFileSync(envPath, 'utf-8');
    content.split('\n').forEach(line => {
      const [key, ...valueParts] = line.split('=');
      if (key && valueParts.length > 0) {
        const value = valueParts.join('=').trim();
        process.env[key.trim()] = value;
      }
    });
  }
}

loadEnv();

async function runMigration() {
  const pool = new Pool({
    user: process.env.DB_USER || 'postgres',
    host: process.env.DB_HOST || 'localhost',
    database: process.env.DB_NAME || 'crm',
    password: process.env.DB_PASSWORD || 'postgres',
    port: parseInt(process.env.DB_PORT || '5432'),
  });

  const client = await pool.connect();
  
  try {
    console.log('🔄 Running migration: Adding visit reminder columns...\n');

    // Add task_reminder_sent column
    console.log('Adding task_reminder_sent column...');
    await client.query(`
      ALTER TABLE crm_weekly_tasks 
      ADD COLUMN IF NOT EXISTS task_reminder_sent BOOLEAN DEFAULT FALSE
    `);
    console.log('✅ task_reminder_sent column added\n');

    // Add task_reminder_sent_on column
    console.log('Adding task_reminder_sent_on column...');
    await client.query(`
      ALTER TABLE crm_weekly_tasks 
      ADD COLUMN IF NOT EXISTS task_reminder_sent_on TIMESTAMP DEFAULT NULL
    `);
    console.log('✅ task_reminder_sent_on column added\n');

    // Create index (try simple index first, then composite if possible)
    console.log('Creating index for reminder queries...');
    try {
      await client.query(`
        CREATE INDEX IF NOT EXISTS idx_weekly_tasks_reminder_sent 
        ON crm_weekly_tasks (task_reminder_sent)
      `);
      console.log('✅ Index created\n');
    } catch (indexError) {
      console.log('⚠️ Index creation failed, but columns were added. Error:', indexError.message);
    }

    // Verify the columns exist
    const verifyResult = await client.query(`
      SELECT column_name, data_type, is_nullable, column_default 
      FROM information_schema.columns 
      WHERE table_name = 'crm_weekly_tasks' 
      AND column_name IN ('task_reminder_sent', 'task_reminder_sent_on')
      ORDER BY column_name
    `);

    console.log('📋 Verification - New columns:');
    verifyResult.rows.forEach(row => {
      console.log(`   - ${row.column_name}: ${row.data_type} (nullable: ${row.is_nullable}, default: ${row.column_default})`);
    });

    console.log('\n✅ Migration completed successfully!');
    console.log('\n📌 Next Steps:');
    console.log('   1. The reminder API is available at: GET/POST /api/weekly-tasks/send-reminders');
    console.log('   2. Set up a daily cron job to call this endpoint (e.g., at 9:00 AM)');
    console.log('   3. Or manually trigger reminders by visiting the endpoint');

  } catch (error) {
    console.error('❌ Migration failed:', error.message);
    process.exit(1);
  } finally {
    client.release();
    await pool.end();
  }
}

runMigration();

