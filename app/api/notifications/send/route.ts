// app/api/notifications/send/route.ts
// Sends push notifications via Firebase Admin SDK
// Supports: specific user (by email/token), topic, all users, scheduled sends

import { NextRequest, NextResponse } from 'next/server';
import { Pool } from 'pg';

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: process.env.NODE_ENV === 'production' ? { rejectUnauthorized: false } : false,
});

const FCM_ENDPOINT = 'https://fcm.googleapis.com/v1/projects/' + process.env.FIREBASE_PROJECT_ID + '/messages:send';

// ─── Build FCM message ────────────────────────────────────────────────────────
function buildFcmMessage({
  token,
  topic,
  title,
  body,
  type = 'general',
  data = {},
}: {
  token?: string;
  topic?: string;
  title: string;
  body: string;
  type?: string;
  data?: Record<string, string>;
}) {
  const message: Record<string, any> = {
    notification: { title, body },
    data: { type, ...data },
    android: {
      priority: 'high',
      notification: {
        channel_id: type === 'order' ? 'jhanasona_orders'
          : type === 'promo' ? 'jhanasona_promotions'
          : 'jhanasona_general',
        color: '#2E7D32',
        icon: 'ic_notification',
      },
    },
  };

  if (token)  message.token = token;
  if (topic)  message.topic = topic;

  return { message };
}

// ─── Get Firebase access token ────────────────────────────────────────────────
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

// ─── Send one FCM message ─────────────────────────────────────────────────────
async function sendFcmMessage(messagePayload: object): Promise<{ success: boolean; messageId?: string; error?: string }> {
  const accessToken = await getFirebaseAccessToken();

  const res = await fetch(FCM_ENDPOINT, {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(messagePayload),
  });

  const result = await res.json();
  if (res.ok) {
    return { success: true, messageId: result.name };
  } else {
    return { success: false, error: result.error?.message || 'FCM send failed' };
  }
}

// ─── Log to DB ────────────────────────────────────────────────────────────────
async function logNotification(params: {
  title: string;
  body: string;
  type: string;
  target: string;        // "user:<email>", "topic:<name>", "all"
  scheduledFor?: string;
  status: 'sent' | 'scheduled' | 'failed';
  fcmMessageId?: string;
  error?: string;
}) {
  await pool.query(
    `INSERT INTO notification_history 
       (title, body, type, target, scheduled_for, status, fcm_message_id, error_message)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8)`,
    [params.title, params.body, params.type, params.target,
     params.scheduledFor || null, params.status,
     params.fcmMessageId || null, params.error || null]
  );
}

// ─── POST /api/notifications/send ────────────────────────────────────────────
export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const {
      title,
      message: bodyText,
      type = 'general',
      targetType,      // "specific_user" | "topic" | "all_users"
      userEmail,       // used when targetType = "specific_user"
      topic,           // used when targetType = "topic"
      extraData = {},
      scheduledFor,    // ISO date string — if set, save for later
    } = body;

    if (!title || !bodyText) {
      return NextResponse.json({ success: false, error: 'title and message are required' }, { status: 400 });
    }

    // ── Scheduled notification ────────────────────────────────────────────
    if (scheduledFor) {
      const schedTime = new Date(scheduledFor);
      if (schedTime <= new Date()) {
        return NextResponse.json({ success: false, error: 'scheduledFor must be in the future' }, { status: 400 });
      }

      const target = targetType === 'specific_user' ? `user:${userEmail}`
        : targetType === 'topic' ? `topic:${topic}`
        : 'all';

      await pool.query(
        `INSERT INTO notification_schedule 
           (title, body, type, target_type, user_email, topic, extra_data, scheduled_for, status)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,'pending')`,
        [title, bodyText, type, targetType, userEmail || null, topic || null,
         JSON.stringify(extraData), scheduledFor]
      );

      await logNotification({ title, body: bodyText, type, target, scheduledFor, status: 'scheduled' });
      return NextResponse.json({ success: true, scheduled: true, scheduledFor });
    }

    // ── Send now ──────────────────────────────────────────────────────────
    const results: any[] = [];

    if (targetType === 'specific_user') {
      // Look up user's FCM token(s) - Use case-insensitive lookup
      const { rows } = await pool.query(
        'SELECT token FROM fcm_tokens WHERE LOWER(user_email) = LOWER($1)',
        [userEmail]
      );

      if (rows.length === 0) {
        return NextResponse.json({ success: false, error: `No FCM token found for ${userEmail}` }, { status: 404 });
      }

      for (const row of rows) {
        const payload = buildFcmMessage({ token: row.token, title, body: bodyText, type, data: extraData });
        const result = await sendFcmMessage(payload);
        results.push({ token: row.token.slice(-8), ...result });
        await logNotification({ title, body: bodyText, type, target: `user:${userEmail}`, status: result.success ? 'sent' : 'failed', fcmMessageId: result.messageId, error: result.error });
      }

    } else if (targetType === 'topic') {
      const topicName = topic || 'all_users';
      const payload = buildFcmMessage({ topic: topicName, title, body: bodyText, type, data: extraData });
      const result = await sendFcmMessage(payload);
      results.push({ topic: topicName, ...result });
      await logNotification({ title, body: bodyText, type, target: `topic:${topicName}`, status: result.success ? 'sent' : 'failed', fcmMessageId: result.messageId, error: result.error });

    } else {
      // all_users → send to "all_users" topic (all app users are subscribed to this)
      const payload = buildFcmMessage({ topic: 'all_users', title, body: bodyText, type, data: extraData });
      const result = await sendFcmMessage(payload);
      results.push({ topic: 'all_users', ...result });
      await logNotification({ title, body: bodyText, type, target: 'all', status: result.success ? 'sent' : 'failed', fcmMessageId: result.messageId, error: result.error });
    }

    const allSuccess = results.every(r => r.success);
    return NextResponse.json({ success: allSuccess, results });

  } catch (err: any) {
    console.error('Notification send error:', err.message);
    return NextResponse.json({ success: false, error: err.message }, { status: 500 });
  }
}
