// scripts/migrate-overlays.js
// Run once: node scripts/migrate-overlays.js
// Adds product_overlays table

require('dotenv').config({ path: '.env.local' });
const { Pool } = require('pg');
const pool = new Pool({ connectionString: process.env.DATABASE_URL });

async function migrate() {
  console.log('Running overlay migration...');
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    await client.query(`
      CREATE TABLE IF NOT EXISTS product_overlays (
        id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        title        TEXT NOT NULL,
        subtitle     TEXT,
        badge_text   TEXT,
        cta_text     TEXT NOT NULL DEFAULT 'Shop Now',
        cta_url      TEXT,
        image_url    TEXT,
        bg_color     TEXT NOT NULL DEFAULT '#2D4B3E',
        accent_color TEXT NOT NULL DEFAULT '#EAE4DB',
        target_type  TEXT NOT NULL DEFAULT 'all_users',
        user_email   TEXT,
        topic        TEXT,
        expires_at   TIMESTAMPTZ,
        status       TEXT NOT NULL DEFAULT 'draft',
        pushed_at    TIMESTAMPTZ,
        fcm_message_id TEXT,
        created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        updated_at   TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );
      CREATE INDEX IF NOT EXISTS idx_overlays_status ON product_overlays(status);
      CREATE INDEX IF NOT EXISTS idx_overlays_created ON product_overlays(created_at DESC);
    `);
    await client.query('COMMIT');
    console.log('product_overlays table ready!');
  } catch (err) {
    await client.query('ROLLBACK');
    console.error('Migration failed:', err.message);
    throw err;
  } finally {
    client.release();
    await pool.end();
  }
}
migrate();
