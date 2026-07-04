// scripts/migrate-razorpay.js
// Adds Razorpay payment columns to the orders table and creates the payments audit table.
// Run once: node scripts/migrate-razorpay.js

require('dotenv').config({ path: '.env.local' });
const { Pool } = require('pg');

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: process.env.DATABASE_URL.includes('amazonaws.com') ? { rejectUnauthorized: false } : false,
});

async function migrate() {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    // ── 1. Add Razorpay columns to orders table (idempotent) ─────────────────
    await client.query(`
      ALTER TABLE orders
        ADD COLUMN IF NOT EXISTS razorpay_order_id   TEXT,
        ADD COLUMN IF NOT EXISTS razorpay_payment_id TEXT,
        ADD COLUMN IF NOT EXISTS razorpay_signature  TEXT,
        ADD COLUMN IF NOT EXISTS payment_status      TEXT NOT NULL DEFAULT 'unpaid';
    `);
    console.log('✅ orders table: Razorpay columns added (or already present)');

    // ── 2. Create payments audit table ────────────────────────────────────────
    await client.query(`
      CREATE TABLE IF NOT EXISTS payments (
        id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        order_id            UUID NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
        razorpay_order_id   TEXT NOT NULL,
        razorpay_payment_id TEXT NOT NULL UNIQUE,
        razorpay_signature  TEXT NOT NULL,
        amount              NUMERIC(12,2) NOT NULL,
        currency            TEXT NOT NULL DEFAULT 'INR',
        status              TEXT NOT NULL DEFAULT 'captured',
        created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );
    `);
    console.log('✅ payments table created (or already present)');

    // ── 3. Add indexes for fast lookups ───────────────────────────────────────
    await client.query(`
      CREATE INDEX IF NOT EXISTS idx_orders_razorpay_order_id
        ON orders (razorpay_order_id);

      CREATE INDEX IF NOT EXISTS idx_payments_order_id
        ON payments (order_id);

      CREATE INDEX IF NOT EXISTS idx_payments_razorpay_payment_id
        ON payments (razorpay_payment_id);
    `);
    console.log('✅ Indexes created (or already present)');

    await client.query('COMMIT');
    console.log('\n🎉 Razorpay migration completed successfully!');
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
