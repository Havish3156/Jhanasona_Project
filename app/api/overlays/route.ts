import { NextRequest, NextResponse } from 'next/server';
import { Pool } from 'pg';

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: process.env.NODE_ENV === 'production' ? { rejectUnauthorized: false } : false,
});

export async function GET(req: NextRequest) {
  try {
    const { rows } = await pool.query(
      `SELECT * FROM product_overlays ORDER BY created_at DESC LIMIT 100`
    );
    return NextResponse.json({ success: true, data: rows });
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err.message }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const {
      title, subtitle, badge_text, cta_text = 'Shop Now',
      cta_url, image_url, bg_color = '#2D4B3E', accent_color = '#EAE4DB',
      target_type = 'all_users', user_email, topic, expires_at,
    } = body;

    if (!title) {
      return NextResponse.json({ success: false, error: 'title is required' }, { status: 400 });
    }

    const { rows } = await pool.query(
      `INSERT INTO product_overlays
         (title, subtitle, badge_text, cta_text, cta_url, image_url,
          bg_color, accent_color, target_type, user_email, topic, expires_at, status)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,'draft')
       RETURNING *`,
      [title, subtitle || null, badge_text || null, cta_text,
       cta_url || null, image_url || null, bg_color, accent_color,
       target_type, user_email || null, topic || null, expires_at || null]
    );
    return NextResponse.json({ success: true, data: rows[0] }, { status: 201 });
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err.message }, { status: 500 });
  }
}
