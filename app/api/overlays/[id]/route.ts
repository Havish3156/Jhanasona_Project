import { NextRequest, NextResponse } from 'next/server';
import { Pool } from 'pg';

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: process.env.NODE_ENV === 'production' ? { rejectUnauthorized: false } : false,
});

export async function PATCH(req: NextRequest, { params }: { params: { id: string } }) {
  try {
    const body = await req.json();
    const {
      title, subtitle, badge_text, cta_text, cta_url, image_url,
      bg_color, accent_color, target_type, user_email, topic, expires_at,
    } = body;

    const { rows } = await pool.query(
      `UPDATE product_overlays SET
         title=$1, subtitle=$2, badge_text=$3, cta_text=$4, cta_url=$5,
         image_url=$6, bg_color=$7, accent_color=$8, target_type=$9,
         user_email=$10, topic=$11, expires_at=$12, updated_at=NOW()
       WHERE id=$13 RETURNING *`,
      [title, subtitle || null, badge_text || null, cta_text || 'Shop Now',
       cta_url || null, image_url || null, bg_color || '#2D4B3E',
       accent_color || '#EAE4DB', target_type || 'all_users',
       user_email || null, topic || null, expires_at || null, params.id]
    );
    if (rows.length === 0) {
      return NextResponse.json({ success: false, error: 'Not found' }, { status: 404 });
    }
    return NextResponse.json({ success: true, data: rows[0] });
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err.message }, { status: 500 });
  }
}

export async function DELETE(_req: NextRequest, { params }: { params: { id: string } }) {
  try {
    await pool.query('DELETE FROM product_overlays WHERE id=$1', [params.id]);
    return NextResponse.json({ success: true });
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err.message }, { status: 500 });
  }
}
