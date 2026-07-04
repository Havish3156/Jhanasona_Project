// scripts/migrate-notifications.js
// Run once: node scripts/migrate-notifications.js
// Adds fcm_tokens, notification_history, notification_schedule tables

require('dotenv').config({ path: '.env.local' });
const { Pool } = require('pg');

const pool = new Pool({ connectionString: process.env.DATABASE_URL });

async function migrate() {
  console.log('🚀 Running FCM notifications migration...');
  const client = await pool.connect();

  try {
    await client.query('BEGIN');

    // ── fcm_tokens ──────────────────────────────────────────────────────────
    await client.query(`
      CREATE TABLE IF NOT EXISTS fcm_tokens (
        id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        token       TEXT NOT NULL UNIQUE,
        user_email  TEXT,
        device_info TEXT,
        created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );
      CREATE INDEX IF NOT EXISTS idx_fcm_tokens_email ON fcm_tokens(user_email);
    `);
    console.log('✅ fcm_tokens table ready');

    // ── notification_history ────────────────────────────────────────────────
    await client.query(`
      CREATE TABLE IF NOT EXISTS notification_history (
        id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        title          TEXT NOT NULL,
        body           TEXT NOT NULL,
        type           TEXT NOT NULL DEFAULT 'general',
        target         TEXT NOT NULL,   -- "user:<email>", "topic:<name>", "all"
        scheduled_for  TIMESTAMPTZ,
        status         TEXT NOT NULL DEFAULT 'sent',  -- sent | scheduled | failed
        fcm_message_id TEXT,
        error_message  TEXT,
        created_at     TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );
      CREATE INDEX IF NOT EXISTS idx_notif_history_created ON notification_history(created_at DESC);
    `);
    console.log('✅ notification_history table ready');

    // ── notification_schedule ───────────────────────────────────────────────
    await client.query(`
      CREATE TABLE IF NOT EXISTS notification_schedule (
        id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        title        TEXT NOT NULL,
        body         TEXT NOT NULL,
        type         TEXT NOT NULL DEFAULT 'general',
        target_type  TEXT NOT NULL,   -- specific_user | topic | all_users
        user_email   TEXT,
        topic        TEXT,
        extra_data   JSONB NOT NULL DEFAULT '{}',
        scheduled_for TIMESTAMPTZ NOT NULL,
        status       TEXT NOT NULL DEFAULT 'pending',  -- pending | sent | cancelled | failed
        sent_at      TIMESTAMPTZ,
        created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );
      CREATE INDEX IF NOT EXISTS idx_notif_schedule_due ON notification_schedule(scheduled_for, status);
    `);
    console.log('✅ notification_schedule table ready');

    await client.query('COMMIT');
    console.log('\n🎉 FCM migration complete!');
    console.log('\nNext steps:');
    console.log('  1. Add FIREBASE_PROJECT_ID to .env.local');
    console.log('  2. Add FIREBASE_SERVICE_ACCOUNT (JSON string) to .env.local');
    console.log('  3. Download google-services.json from Firebase Console → place in app/');
    console.log('  4. Sync your Android project');

  } catch (err) {
    await client.query('ROLLBACK');
    console.error('❌ Migration failed:', err.message);
    throw err;
  } finally {
    client.release();
    await pool.end();
  }
}

migrate();
