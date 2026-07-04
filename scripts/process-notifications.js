// scripts/process-notifications.js
// Run this script periodically (e.g., every minute) to send scheduled notifications
// Command: node scripts/process-notifications.js

require('dotenv').config({ path: '.env.local' });
const { Pool } = require('pg');
const crypto = require('crypto');

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: process.env.NODE_ENV === 'production' ? { rejectUnauthorized: false } : false,
});

const FCM_ENDPOINT = `https://fcm.googleapis.com/v1/projects/${process.env.FIREBASE_PROJECT_ID}/messages:send`;

async function getFirebaseAccessToken() {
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
  const privateKey = crypto.createPrivateKey({
    key: sa.private_key,
    format: 'pem',
    type: 'pkcs8',
  });

  const signer = crypto.createSign('RSA-SHA256');
  signer.update(signingInput);
  signer.end();
  const signature = signer.sign(privateKey, 'base64url');

  const jwt = `${signingInput}.${signature}`;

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

async function sendFcm(messagePayload) {
  const token = await getFirebaseAccessToken();
  const res = await fetch(FCM_ENDPOINT, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(messagePayload),
  });
  const json = await res.json();
  return res.ok ? { success: true, messageId: json.name } : { success: false, error: json.error?.message };
}

function buildFcmMessage({ token, topic, title, body, type, data }) {
  const message = {
    notification: { title, body },
    data: { type: type || 'general', ...data },
    android: {
      priority: 'high',
      notification: {
        channel_id: type === 'order' ? 'jhanasona_orders' : (type === 'promo' ? 'jhanasona_promotions' : 'jhanasona_general'),
        color: '#2D4B3E',
      },
    },
  };
  if (token) message.token = token;
  if (topic) message.topic = topic;
  return { message };
}

async function processScheduled() {
  console.log(`[${new Date().toISOString()}] Checking for scheduled notifications...`);
  const client = await pool.connect();
  try {
    // Get pending notifications that are due
    const { rows } = await client.query(
      `SELECT * FROM notification_schedule
       WHERE status = 'pending' AND scheduled_for <= NOW()
       ORDER BY scheduled_for ASC`
    );

    if (rows.length === 0) {
      console.log('No notifications due.');
      return;
    }

    console.log(`Processing ${rows.length} notifications...`);

    for (const row of rows) {
      console.log(`Sending: "${row.title}" to ${row.target_type}...`);

      let result = { success: false, error: 'Unknown target' };

      try {
        if (row.target_type === 'specific_user') {
          const tokenRow = await client.query('SELECT token FROM fcm_tokens WHERE LOWER(user_email) = LOWER($1)', [row.user_email]);
          if (tokenRow.rows.length > 0) {
            // Send to all tokens for this user
            for (const t of tokenRow.rows) {
              result = await sendFcm(buildFcmMessage({
                token: t.token,
                title: row.title,
                body: row.body,
                type: row.type,
                data: row.extra_data
              }));
            }
          } else {
            result = { success: false, error: `No tokens found for ${row.user_email}` };
          }
        } else {
          // topic or all_users
          const topic = row.target_type === 'topic' ? row.topic : 'all_users';
          result = await sendFcm(buildFcmMessage({
            topic: topic,
            title: row.title,
            body: row.body,
            type: row.type,
            data: row.extra_data
          }));
        }

        if (result.success) {
          await client.query(
            "UPDATE notification_schedule SET status = 'sent', sent_at = NOW() WHERE id = $1",
            [row.id]
          );
          console.log(`✅ Sent: ${row.id}`);
        } else {
          await client.query(
            "UPDATE notification_schedule SET status = 'failed' WHERE id = $1",
            [row.id]
          );
          console.log(`❌ Failed: ${row.id} - ${result.error}`);
        }

        // Log to history
        await client.query(
          `INSERT INTO notification_history (title, body, type, target, status, fcm_message_id, error_message)
           VALUES ($1,$2,$3,$4,$5,$6,$7)`,
          [row.title, row.body, row.type, row.user_email || row.topic || 'all',
           result.success ? 'sent' : 'failed', result.messageId || null, result.error || null]
        );

      } catch (err) {
        console.error(`Error processing notification ${row.id}:`, err.message);
      }
    }
  } catch (err) {
    console.error('Database error:', err.message);
  } finally {
    client.release();
  }
}

// Run immediately, then every 60 seconds
processScheduled();
setInterval(processScheduled, 60000);
