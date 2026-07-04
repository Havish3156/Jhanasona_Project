// app/api/fcm-tokens/route.ts
// Receives and stores FCM tokens from the Android app

import { NextRequest, NextResponse } from 'next/server';
import { Pool } from 'pg';

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: process.env.NODE_ENV === 'production' ? { rejectUnauthorized: false } : false,
});

// Ensure the fcm_tokens table exists
async function ensureTable() {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS fcm_tokens (
      id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      token        TEXT NOT NULL UNIQUE,
      user_email   TEXT,
      device_info  TEXT,
      created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at   TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
    CREATE INDEX IF NOT EXISTS idx_fcm_tokens_email ON fcm_tokens(user_email);
    CREATE INDEX IF NOT EXISTS idx_fcm_tokens_token ON fcm_tokens(token);
  `);
}

// POST /api/fcm-tokens  — called by Android app on login / token refresh
export async function POST(req: NextRequest) {
  try {
    await ensureTable();

    const body = await req.json();
    const { token, userEmail, deviceInfo } = body;
    // Normalize email: trim and lowercase to prevent "No FCM token" errors due to capitalization
    const normalizedEmail = userEmail ? userEmail.trim().toLowerCase() : null;

    if (!token) {
      return NextResponse.json({ success: false, error: 'token is required' }, { status: 400 });
    }

    // Upsert: insert or update if token already exists
    await pool.query(
      `INSERT INTO fcm_tokens (token, user_email, device_info, updated_at)
       VALUES ($1, $2, $3, NOW())
       ON CONFLICT (token) DO UPDATE
         SET user_email  = EXCLUDED.user_email,
             device_info = EXCLUDED.device_info,
             updated_at  = NOW()`,
      [token, normalizedEmail, deviceInfo || null]
    );

    return NextResponse.json({ success: true });
  } catch (err: any) {
    console.error('FCM token registration error:', err.message);
    return NextResponse.json({ success: false, error: err.message }, { status: 500 });
  }
}

// GET /api/fcm-tokens — admin only, lists all tokens (for debugging)
export async function GET(req: NextRequest) {
  try {
    await ensureTable();
    const { rows } = await pool.query('SELECT id, token, user_email, device_info, updated_at FROM fcm_tokens ORDER BY updated_at DESC LIMIT 500');
    return NextResponse.json({ success: true, data: rows });
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err.message }, { status: 500 });
  }
}
