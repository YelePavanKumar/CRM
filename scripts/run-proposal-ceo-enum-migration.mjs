/**
 * Adds proposal_status_enum values for CEO approval workflow.
 * Reads DB_* from .env.local (same as app/lib/db.js).
 */
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import pg from 'pg';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(__dirname, '..');
const envPath = path.join(root, '.env.local');

function loadEnvLocal() {
  const env = {};
  if (!fs.existsSync(envPath)) {
    console.error('Missing .env.local — set DB_HOST, DB_USER, DB_PASSWORD, DB_NAME');
    process.exit(1);
  }
  for (const line of fs.readFileSync(envPath, 'utf8').split(/\r?\n/)) {
    const t = line.trim();
    if (!t || t.startsWith('#')) continue;
    const i = t.indexOf('=');
    if (i === -1) continue;
    env[t.slice(0, i).trim()] = t.slice(i + 1).trim();
  }
  return env;
}

const env = loadEnvLocal();
const client = new pg.Client({
  host: env.DB_HOST || 'localhost',
  user: env.DB_USER || 'postgres',
  password: env.DB_PASSWORD || 'postgres',
  database: env.DB_NAME || 'crm',
  port: parseInt(env.DB_PORT || '5432', 10),
});

async function main() {
  await client.connect();
  try {
    await client.query(
      `ALTER TYPE proposal_status_enum ADD VALUE IF NOT EXISTS 'pending_ceo_approval'`
    );
    await client.query(
      `ALTER TYPE proposal_status_enum ADD VALUE IF NOT EXISTS 'ceo_approved'`
    );
    console.log('Done: enum values pending_ceo_approval and ceo_approved are present.');
  } catch (e) {
    const msg = String(e.message || e);
    if (msg.includes('IF NOT EXISTS') || msg.includes('syntax error')) {
      console.log('Retrying without IF NOT EXISTS (PostgreSQL < 15)...');
      try {
        await client.query(`ALTER TYPE proposal_status_enum ADD VALUE 'pending_ceo_approval'`);
      } catch (e2) {
        if (!/already exists/i.test(String(e2.message)) && !/duplicate/i.test(String(e2.message))) throw e2;
        console.log('(pending_ceo_approval already exists)');
      }
      try {
        await client.query(`ALTER TYPE proposal_status_enum ADD VALUE 'ceo_approved'`);
      } catch (e2) {
        if (!/already exists/i.test(String(e2.message)) && !/duplicate/i.test(String(e2.message))) throw e2;
        console.log('(ceo_approved already exists)');
      }
      console.log('Done.');
    } else {
      throw e;
    }
  } finally {
    await client.end();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
