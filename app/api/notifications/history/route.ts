// app/api/notifications/history/route.ts
// Returns notification history from the DB

import { NextRequest, NextResponse } from 'next/server';
import { Pool } from 'pg';

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: process.env.NODE_ENV === 'production' ? { rejectUnauthorized: false } : false,
});

export async function GET(req: NextRequest) {
  try {
    const { rows } = await pool.query(
      `SELECT * FROM notification_history ORDER BY created_at DESC LIMIT 200`
    );
    return NextResponse.json({ success: true, data: rows });
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err.message }, { status: 500 });
  }
}
