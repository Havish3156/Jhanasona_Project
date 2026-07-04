import { Pool } from 'pg';

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: process.env.DATABASE_URL?.includes('amazonaws.com') ? { rejectUnauthorized: false } : false,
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

  const keyData = sa.private_key.replace(/-----[^-]+-----/g, '').replace(/\s/g, '');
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

export async function sendFcmMessage(messagePayload: object): Promise<{ success: boolean; messageId?: string; error?: string }> {
  try {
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
  } catch (err: any) {
    return { success: false, error: err.message };
  }
}

export function buildFcmMessage({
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
      },
    },
  };

  if (token)  message.token = token;
  if (topic)  message.topic = topic;

  return { message };
}
