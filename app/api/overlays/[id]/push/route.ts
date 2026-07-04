// app/api/overlays/[id]/push/route.ts
// Pushes a product overlay to devices via FCM data message

import { NextRequest, NextResponse } from 'next/server';
import { Pool } from 'pg';

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: process.env.NODE_ENV === 'production' ? { rejectUnauthorized: false } : false,
});

const FCM_ENDPOINT = `https://fcm.googleapis.com/v1/projects/${process.env.FIREBASE_PROJECT_ID}/messages:send`;

async function getFirebaseAccessToken(): Promise<string> {
  const sa = JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT || '{}');
  if (!sa.private_key || !sa.client_email) {
    throw new Error('FIREBASE_SERVICE_ACCOUNT is not configured correctly in .env.local');
  }

  const now = Math.floor(Date.now() / 1000);
  const payload = {
    iss: sa.client_email,
    scope: 'https://www.googleapis.com/auth/firebase.messaging',
    aud: 'https://oauth2.googleapis.com/token',
    iat: now,
    exp: now + 3600,
  };

  const header = Buffer.from(JSON.stringify({ alg: 'RS256', typ: 'JWT' })).toString('base64url');
  const payloadB64 = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const signingInput = `${header}.${payloadB64}`;

  const keyData = sa.private_key
    .replace(/-----[^-]+-----/g, '')
    .replace(/\s/g, '');

  const binaryKey = Buffer.from(keyData, 'base64');

  const cryptoKey = await crypto.subtle.importKey(
    'pkcs8',
    binaryKey,
    { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' },
    false,
    ['sign']
  );

  const sig = await crypto.subtle.sign('RSASSA-PKCS1-v1_5', cryptoKey, new TextEncoder().encode(signingInput));
  const jwt = `${signingInput}.${Buffer.from(sig).toString('base64url')}`;

  const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: `grant_type=urn:ietf:params:oauth:grant-type:jwt-bearer&assertion=${jwt}`,
  });

  const td = await tokenRes.json();
  if (!td.access_token) {
    throw new Error(`Failed to get FCM access token: ${td.error_description || td.error || JSON.stringify(td)}`);
  }
  return td.access_token;
}

async function sendFcm(messagePayload: object) {
  const token = await getFirebaseAccessToken();
  const res = await fetch(FCM_ENDPOINT, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(messagePayload),
  });
  const json = await res.json();
  return res.ok ? { success: true, messageId: json.name } : { success: false, error: json.error?.message };
}

export async function POST(_req: NextRequest, { params }: { params: { id: string } }) {
  try {
    // Fetch overlay from DB
    const { rows } = await pool.query(
      'SELECT * FROM product_overlays WHERE id=$1', [params.id]
    );
    if (rows.length === 0) {
      return NextResponse.json({ success: false, error: 'Overlay not found' }, { status: 404 });
    }
    const overlay = rows[0];

    // Build overlay_data JSON (what the app will parse)
    // We append a timestamp to the ID to bypass the app's "seen" cache for testing/repeated sends
    const overlayData = JSON.stringify({
      id:           `${overlay.id}_${Date.now()}`,
      title:        overlay.title,
      subtitle:     overlay.subtitle     || '',
      badge_text:   overlay.badge_text   || '',
      cta_text:     overlay.cta_text     || 'Shop Now',
      cta_url:      overlay.cta_url      || '',
      image_url:    overlay.image_url    || '',
      bg_color:     overlay.bg_color     || '#2D4B3E',
      accent_color: overlay.accent_color || '#EAE4DB',
      expires_at:   overlay.expires_at
        ? new Date(overlay.expires_at).getTime()
        : Date.now() + (365 * 24 * 60 * 60 * 1000), // Default to 1 year in future if no expiry set
    });

    // FCM message — data-only so onMessageReceived() fires even in background
    const buildMessage = (token?: string, topic?: string) => ({
      message: {
        ...(token ? { token } : {}),
        ...(topic ? { topic } : {}),
        // Short notification so system tray shows something when app is closed
        notification: {
          title: overlay.title,
          body:  overlay.subtitle || 'Tap to see our latest offer',
        },
        data: {
          type:         'overlay',
          overlay_data: overlayData,
          title:        overlay.title,
          body:         overlay.subtitle || 'Tap to see our latest offer',
        },
        android: {
          priority: 'high',
          notification: {
            channel_id: 'jhanasona_promotions',
            color:      '#2D4B3E',
          },
        },
      },
    });

    let result: any;

    if (overlay.target_type === 'specific_user') {
      const tokenRow = await pool.query(
        'SELECT token FROM fcm_tokens WHERE LOWER(user_email)=LOWER($1) LIMIT 1',
        [overlay.user_email]
      );
      if (tokenRow.rows.length === 0) {
        return NextResponse.json({ success: false, error: `No token for ${overlay.user_email}` }, { status: 404 });
      }
      result = await sendFcm(buildMessage(tokenRow.rows[0].token));
    } else if (overlay.target_type === 'topic') {
      result = await sendFcm(buildMessage(undefined, overlay.topic || 'all_users'));
    } else {
      result = await sendFcm(buildMessage(undefined, 'all_users'));
    }

    // Update status in DB
    if (result.success) {
      await pool.query(
        `UPDATE product_overlays SET status='pushed', pushed_at=NOW(), fcm_message_id=$1 WHERE id=$2`,
        [result.messageId, params.id]
      );
    }

    return NextResponse.json({ success: result.success, result });
  } catch (err: any) {
    console.error('Overlay push error:', err.message);
    return NextResponse.json({ success: false, error: err.message }, { status: 500 });
  }
}
