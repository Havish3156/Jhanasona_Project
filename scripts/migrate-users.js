// scripts/migrate-users.js
// Adds missing columns to the users table for Google Auth and Phone number support.
// Run: node scripts/migrate-users.js

require('dotenv').config({ path: '.env.local' });
const { Pool } = require('pg');

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: process.env.DATABASE_URL.includes('amazonaws.com') ? { rejectUnauthorized: false } : false,
});

async function migrate() {
  console.log('🚀 Starting users table migration...');
  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    console.log('Adding missing columns to users table...');
    await client.query(`
      ALTER TABLE users
        ADD COLUMN IF NOT EXISTS phone_number TEXT,
        ADD COLUMN IF NOT EXISTS provider     TEXT NOT NULL DEFAULT 'local',
        ADD COLUMN IF NOT EXISTS google_id    TEXT UNIQUE,
        ADD COLUMN IF NOT EXISTS avatar_url   TEXT;
    `);

    // Also ensure password_hash is nullable (for Google-only users)
    await client.query(`
      ALTER TABLE users ALTER COLUMN password_hash DROP NOT NULL;
    `);

    await client.query('COMMIT');
    console.log('✅ Users table migration completed successfully!');
  } catch (err) {
    await client.query('ROLLBACK');
    console.error('❌ Migration failed:', err.message);
    process.exit(1);
  } finally {
    client.release();
    await pool.end();
  }
}

migrate();
