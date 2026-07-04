// scripts/migrate.js
// Run this to fix missing database columns: node scripts/migrate.js

require('dotenv').config({ path: '.env.local' });
const { Pool } = require('pg');

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: process.env.DATABASE_URL.includes('amazonaws.com') ? { rejectUnauthorized: false } : false
});

async function migrate() {
  console.log('🚀 Starting migration...');
  const client = await pool.connect();
  try {
    // Add stock column to trees table if it doesn't exist
    console.log('Checking "trees" table for missing columns...');
    await client.query(`
      ALTER TABLE trees ADD COLUMN IF NOT EXISTS stock INT NOT NULL DEFAULT 1;
      ALTER TABLE trees ADD COLUMN IF NOT EXISTS original_price NUMERIC(10,2) NOT NULL DEFAULT 0;
    `);
    console.log('✅ "stock" and "original_price" columns verified in "trees" table.');

    // Ensure products table is healthy
    console.log('Verifying "products" table...');
    await client.query(`
      ALTER TABLE products ALTER COLUMN stock SET DEFAULT 0;
    `);
    console.log('✅ "products" table verified.');

    console.log('🎉 Migration successful! You can now update quantities in the Admin Panel.');
  } catch (err) {
    console.error('❌ Migration failed:', err.message);
  } finally {
    client.release();
    await pool.end();
  }
}

migrate();
