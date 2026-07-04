// app/api/notifications/schedule/route.ts
// Manages scheduled notifications

import { NextRequest, NextResponse } from 'next/server';
import { Pool } from 'pg';

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: process.env.NODE_ENV === 'production' ? { rejectUnauthorized: false } : false,
});

// GET /api/notifications/schedule — list scheduled (pending) notifications
export async function GET() {
  try {
    const { rows } = await pool.query(
      `SELECT * FROM notification_schedule WHERE status='pending' ORDER BY scheduled_for ASC`
    );
    return NextResponse.json({ success: true, data: rows });
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err.message }, { status: 500 });
  }
}

// DELETE /api/notifications/schedule?id=xxx — cancel a scheduled notification
export async function DELETE(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const id = searchParams.get('id');
  if (!id) return NextResponse.json({ success: false, error: 'id required' }, { status: 400 });

  try {
    await pool.query(
      `UPDATE notification_schedule SET status='cancelled' WHERE id=$1 AND status='pending'`,
      [id]
    );
    return NextResponse.json({ success: true });
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err.message }, { status: 500 });
  }
}
