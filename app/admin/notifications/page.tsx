'use client';
// app/admin/notifications/page.tsx
// Full-featured Notifications Manager for JhanaSona Admin Panel
// Features: Send now, Schedule later, Specific user, Topic, All users, History

import { useState, useEffect, useCallback } from 'react';
import { useRouter } from 'next/navigation';

// ─── Types ─────────────────────────────────────────────────────────────────────
interface NotificationHistory {
  id: string;
  title: string;
  body: string;
  type: string;
  target: string;
  scheduled_for: string | null;
  status: 'sent' | 'scheduled' | 'failed';
  fcm_message_id: string | null;
  error_message: string | null;
  created_at: string;
}

interface ScheduledNotification {
  id: string;
  title: string;
  body: string;
  type: string;
  target_type: string;
  user_email: string | null;
  topic: string | null;
  scheduled_for: string;
  status: string;
  created_at: string;
}

type TargetType = 'specific_user' | 'topic' | 'all_users';
type NotifType  = 'general' | 'order' | 'promo';
type SendMode   = 'now' | 'scheduled';
type TabType    = 'compose' | 'scheduled' | 'history';

const TOPICS = ['all_users', 'premium_users', 'eco_warriors', 'tree_adopters', 'offers'];

// ─── Token auth ────────────────────────────────────────────────────────────────
function useAdmin() {
  const [token, setToken] = useState<string | null>(null);
  const router = useRouter();
  useEffect(() => {
    const t = localStorage.getItem('admin_token');
    if (!t) { router.push('/login'); return; }
    setToken(t);
  }, [router]);
  return { token };
}

// ─── Toast ─────────────────────────────────────────────────────────────────────
function Toast({ message, type, onClose }: { message: string; type: 'success' | 'error' | 'info'; onClose: () => void }) {
  useEffect(() => { const t = setTimeout(onClose, 4000); return () => clearTimeout(t); }, [onClose]);
  const colors = { success: '#22c55e', error: '#ef4444', info: '#3b82f6' };
  return (
    <div style={{
      position: 'fixed', top: 20, right: 20, zIndex: 9999,
      background: colors[type], color: '#fff', padding: '12px 20px',
      borderRadius: 10, boxShadow: '0 4px 20px rgba(0,0,0,0.2)',
      maxWidth: 360, fontSize: 14, fontWeight: 500,
    }}>
      {type === 'success' ? '✅' : type === 'error' ? '❌' : 'ℹ️'} {message}
    </div>
  );
}

// ─── Status badge ──────────────────────────────────────────────────────────────
function StatusBadge({ status }: { status: string }) {
  const styles: Record<string, { bg: string; color: string }> = {
    sent:      { bg: '#dcfce7', color: '#16a34a' },
    scheduled: { bg: '#dbeafe', color: '#1d4ed8' },
    failed:    { bg: '#fee2e2', color: '#dc2626' },
    cancelled: { bg: '#f3f4f6', color: '#6b7280' },
    pending:   { bg: '#fef3c7', color: '#d97706' },
  };
  const s = styles[status] || styles.pending;
  return (
    <span style={{ background: s.bg, color: s.color, padding: '2px 10px', borderRadius: 20, fontSize: 12, fontWeight: 600 }}>
      {status}
    </span>
  );
}

// ─── Main Page ────────────────────────────────────────────────────────────────
export default function NotificationsPage() {
  const { token } = useAdmin();
  const [tab, setTab] = useState<TabType>('compose');
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' | 'info' } | null>(null);
  const [sending, setSending] = useState(false);
  const [history, setHistory] = useState<NotificationHistory[]>([]);
  const [scheduled, setScheduled] = useState<ScheduledNotification[]>([]);

  // Compose form state
  const [title,      setTitle]      = useState('');
  const [message,    setMessage]    = useState('');
  const [notifType,  setNotifType]  = useState<NotifType>('general');
  const [targetType, setTargetType] = useState<TargetType>('all_users');
  const [userEmail,  setUserEmail]  = useState('');
  const [topic,      setTopic]      = useState('all_users');
  const [sendMode,   setSendMode]   = useState<SendMode>('now');
  const [schedDate,  setSchedDate]  = useState('');
  const [schedTime,  setSchedTime]  = useState('');

  const showToast = useCallback((message: string, type: 'success' | 'error' | 'info' = 'success') => {
    setToast({ message, type });
  }, []);

  const authH = useCallback(() => ({
    'Content-Type': 'application/json',
    'Authorization': `Bearer ${token}`,
  }), [token]);

  // ── Fetch data ──────────────────────────────────────────────────────────────
  const fetchHistory = useCallback(async () => {
    if (!token) return;
    try {
      const res = await fetch('/api/notifications/history', { headers: authH() });
      const data = await res.json();
      if (data.success) setHistory(data.data);
    } catch { /* silently fail */ }
  }, [token, authH]);

  const fetchScheduled = useCallback(async () => {
    if (!token) return;
    try {
      const res = await fetch('/api/notifications/schedule', { headers: authH() });
      const data = await res.json();
      if (data.success) setScheduled(data.data);
    } catch { /* silently fail */ }
  }, [token, authH]);

  useEffect(() => {
    if (tab === 'history')   fetchHistory();
    if (tab === 'scheduled') fetchScheduled();
  }, [tab, fetchHistory, fetchScheduled]);

  // ── Send notification ────────────────────────────────────────────────────────
  const handleSend = async () => {
    if (!title.trim() || !message.trim()) {
      showToast('Title and message are required', 'error'); return;
    }
    if (targetType === 'specific_user' && !userEmail.trim()) {
      showToast('Please enter a user email', 'error'); return;
    }
    if (sendMode === 'scheduled' && (!schedDate || !schedTime)) {
      showToast('Please set schedule date and time', 'error'); return;
    }

    setSending(true);
    try {
      const body: Record<string, any> = {
        title: title.trim(),
        message: message.trim(),
        type: notifType,
        targetType,
        userEmail: targetType === 'specific_user' ? userEmail.trim() : undefined,
        topic: targetType === 'topic' ? topic : undefined,
      };

      if (sendMode === 'scheduled') {
        body.scheduledFor = new Date(`${schedDate}T${schedTime}`).toISOString();
      }

      const res  = await fetch('/api/notifications/send', { method: 'POST', headers: authH(), body: JSON.stringify(body) });
      const data = await res.json();

      if (data.success) {
        showToast(sendMode === 'scheduled' ? `Scheduled for ${schedDate} ${schedTime}` : 'Notification sent successfully!', 'success');
        // Reset form
        setTitle(''); setMessage(''); setUserEmail('');
        setSendMode('now'); setSchedDate(''); setSchedTime('');
      } else {
        showToast(data.error || 'Failed to send notification', 'error');
      }
    } catch (err) {
      showToast('Network error — please try again', 'error');
    } finally {
      setSending(false);
    }
  };

  // ── Cancel scheduled ─────────────────────────────────────────────────────────
  const cancelScheduled = async (id: string) => {
    if (!confirm('Cancel this scheduled notification?')) return;
    const res = await fetch(`/api/notifications/schedule?id=${id}`, { method: 'DELETE', headers: authH() });
    const data = await res.json();
    if (data.success) { showToast('Notification cancelled'); fetchScheduled(); }
    else showToast('Failed to cancel', 'error');
  };

  if (!token) return null;

  // ─── Styles ──────────────────────────────────────────────────────────────────
  const inputStyle: React.CSSProperties = {
    width: '100%', padding: '10px 14px', borderRadius: 8,
    border: '1.5px solid #d1fae5', background: '#f0fdf4',
    fontSize: 14, color: '#1a2e1a', outline: 'none', boxSizing: 'border-box',
  };
  const labelStyle: React.CSSProperties = { display: 'block', fontSize: 13, fontWeight: 600, color: '#166534', marginBottom: 6 };
  const cardStyle: React.CSSProperties = { background: '#fff', borderRadius: 14, padding: '24px', boxShadow: '0 2px 12px rgba(0,0,0,0.07)', marginBottom: 16 };
  const chipStyle = (active: boolean): React.CSSProperties => ({
    padding: '7px 18px', borderRadius: 20, border: '1.5px solid',
    borderColor: active ? '#16a34a' : '#d1fae5',
    background: active ? '#16a34a' : '#f0fdf4',
    color: active ? '#fff' : '#166534',
    cursor: 'pointer', fontSize: 13, fontWeight: 600,
  });

  return (
    <div style={{ minHeight: '100vh', background: '#f9fafb', padding: '32px 24px', maxWidth: 900, margin: '0 auto' }}>
      {toast && <Toast message={toast.message} type={toast.type} onClose={() => setToast(null)} />}

      {/* Header */}
      <div style={{ marginBottom: 28 }}>
        <h1 style={{ fontSize: 26, fontWeight: 800, color: '#1a2e1a', margin: 0 }}>🔔 Push Notifications</h1>
        <p style={{ color: '#5a7a5a', fontSize: 14, marginTop: 6 }}>
          Send push & in-app notifications to JhanaSona users
        </p>
      </div>

      {/* Tabs */}
      <div style={{ display: 'flex', gap: 8, marginBottom: 24 }}>
        {(['compose', 'scheduled', 'history'] as TabType[]).map(t => (
          <button key={t} onClick={() => setTab(t)} style={chipStyle(tab === t)}>
            {t === 'compose' ? '✏️ Compose' : t === 'scheduled' ? '⏰ Scheduled' : '📋 History'}
          </button>
        ))}
      </div>

      {/* ── COMPOSE TAB ────────────────────────────────────────────────────── */}
      {tab === 'compose' && (
        <div style={cardStyle}>
          <h2 style={{ fontSize: 18, fontWeight: 700, color: '#1a2e1a', marginTop: 0, marginBottom: 24 }}>
            Compose Notification
          </h2>

          {/* Notification Type */}
          <div style={{ marginBottom: 20 }}>
            <label style={labelStyle}>Notification Type</label>
            <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
              {[['general', '🌿 General'], ['order', '📦 Order Update'], ['promo', '🎁 Promotion']] .map(([val, label]) => (
                <button key={val} onClick={() => setNotifType(val as NotifType)} style={chipStyle(notifType === val)}>
                  {label}
                </button>
              ))}
            </div>
          </div>

          {/* Title */}
          <div style={{ marginBottom: 16 }}>
            <label style={labelStyle}>Title *</label>
            <input style={inputStyle} placeholder="e.g. New Eco Products Available!" value={title} onChange={e => setTitle(e.target.value)} maxLength={100} />
            <div style={{ fontSize: 11, color: '#9ca3af', textAlign: 'right', marginTop: 4 }}>{title.length}/100</div>
          </div>

          {/* Message */}
          <div style={{ marginBottom: 20 }}>
            <label style={labelStyle}>Message *</label>
            <textarea
              style={{ ...inputStyle, minHeight: 100, resize: 'vertical' } as React.CSSProperties}
              placeholder="e.g. Check out our latest sustainable products and save the planet!"
              value={message}
              onChange={e => setMessage(e.target.value)}
              maxLength={300}
            />
            <div style={{ fontSize: 11, color: '#9ca3af', textAlign: 'right', marginTop: 4 }}>{message.length}/300</div>
          </div>

          {/* Target */}
          <div style={{ marginBottom: 20 }}>
            <label style={labelStyle}>Send To</label>
            <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginBottom: 14 }}>
              {[
                ['all_users',      '📢 All Users'],
                ['topic',          '🏷️ Topic/Segment'],
                ['specific_user',  '👤 Specific User'],
              ].map(([val, label]) => (
                <button key={val} onClick={() => setTargetType(val as TargetType)} style={chipStyle(targetType === val)}>
                  {label}
                </button>
              ))}
            </div>

            {targetType === 'specific_user' && (
              <input
                style={inputStyle}
                placeholder="user@example.com"
                value={userEmail}
                onChange={e => setUserEmail(e.target.value)}
                type="email"
              />
            )}

            {targetType === 'topic' && (
              <select style={inputStyle} value={topic} onChange={e => setTopic(e.target.value)}>
                {TOPICS.map(t => <option key={t} value={t}>{t}</option>)}
              </select>
            )}
          </div>

          {/* Send Mode */}
          <div style={{ marginBottom: 24 }}>
            <label style={labelStyle}>When to Send</label>
            <div style={{ display: 'flex', gap: 10, marginBottom: 14 }}>
              <button onClick={() => setSendMode('now')} style={chipStyle(sendMode === 'now')}>⚡ Send Now</button>
              <button onClick={() => setSendMode('scheduled')} style={chipStyle(sendMode === 'scheduled')}>⏰ Schedule</button>
            </div>

            {sendMode === 'scheduled' && (
              <div style={{ display: 'flex', gap: 12 }}>
                <div style={{ flex: 1 }}>
                  <label style={{ ...labelStyle, fontSize: 12 }}>Date</label>
                  <input style={inputStyle} type="date" value={schedDate} onChange={e => setSchedDate(e.target.value)}
                    min={new Date().toISOString().split('T')[0]} />
                </div>
                <div style={{ flex: 1 }}>
                  <label style={{ ...labelStyle, fontSize: 12 }}>Time</label>
                  <input style={inputStyle} type="time" value={schedTime} onChange={e => setSchedTime(e.target.value)} />
                </div>
              </div>
            )}
          </div>

          {/* Preview */}
          {(title || message) && (
            <div style={{ background: '#1a2e1a', borderRadius: 12, padding: 16, marginBottom: 24 }}>
              <div style={{ color: '#9ca3af', fontSize: 11, marginBottom: 8 }}>📱 Preview</div>
              <div style={{ display: 'flex', gap: 10, alignItems: 'flex-start' }}>
                <div style={{ width: 40, height: 40, borderRadius: 10, background: '#2E7D32', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 20, flexShrink: 0 }}>🌿</div>
                <div>
                  <div style={{ color: '#fff', fontWeight: 700, fontSize: 14 }}>{title || 'Notification Title'}</div>
                  <div style={{ color: '#d1fae5', fontSize: 13, marginTop: 2 }}>{message || 'Notification message body'}</div>
                </div>
              </div>
            </div>
          )}

          {/* Send Button */}
          <button
            onClick={handleSend}
            disabled={sending}
            style={{
              width: '100%', padding: '14px', borderRadius: 10, border: 'none',
              background: sending ? '#9ca3af' : '#16a34a',
              color: '#fff', fontSize: 16, fontWeight: 700, cursor: sending ? 'not-allowed' : 'pointer',
              transition: 'all 0.2s',
            }}
          >
            {sending ? '⏳ Sending...' : sendMode === 'scheduled' ? '⏰ Schedule Notification' : '🚀 Send Notification'}
          </button>
        </div>
      )}

      {/* ── SCHEDULED TAB ──────────────────────────────────────────────────── */}
      {tab === 'scheduled' && (
        <div style={cardStyle}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
            <h2 style={{ fontSize: 18, fontWeight: 700, color: '#1a2e1a', margin: 0 }}>Scheduled Notifications</h2>
            <button onClick={fetchScheduled} style={{ ...chipStyle(false), fontSize: 12 }}>🔄 Refresh</button>
          </div>

          {scheduled.length === 0 ? (
            <div style={{ textAlign: 'center', color: '#9ca3af', padding: '40px 0' }}>
              No scheduled notifications
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              {scheduled.map(n => (
                <div key={n.id} style={{ border: '1.5px solid #d1fae5', borderRadius: 10, padding: 16 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                    <div>
                      <div style={{ fontWeight: 700, fontSize: 14, color: '#1a2e1a' }}>{n.title}</div>
                      <div style={{ color: '#5a7a5a', fontSize: 13, marginTop: 4 }}>{n.body}</div>
                      <div style={{ marginTop: 8, display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                        <StatusBadge status={n.status} />
                        <span style={{ background: '#f0fdf4', color: '#166534', padding: '2px 10px', borderRadius: 20, fontSize: 12 }}>
                          {n.target_type === 'specific_user' ? `👤 ${n.user_email}` : n.target_type === 'topic' ? `🏷️ ${n.topic}` : '📢 All Users'}
                        </span>
                      </div>
                    </div>
                    <div style={{ textAlign: 'right', flexShrink: 0, marginLeft: 16 }}>
                      <div style={{ fontSize: 13, color: '#166534', fontWeight: 600 }}>
                        {new Date(n.scheduled_for).toLocaleDateString()} {new Date(n.scheduled_for).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                      </div>
                      {n.status === 'pending' && (
                        <button
                          onClick={() => cancelScheduled(n.id)}
                          style={{ marginTop: 8, padding: '4px 12px', borderRadius: 8, border: '1px solid #fca5a5', background: '#fee2e2', color: '#dc2626', fontSize: 12, cursor: 'pointer' }}
                        >
                          Cancel
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* ── HISTORY TAB ────────────────────────────────────────────────────── */}
      {tab === 'history' && (
        <div style={cardStyle}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
            <h2 style={{ fontSize: 18, fontWeight: 700, color: '#1a2e1a', margin: 0 }}>Notification History</h2>
            <button onClick={fetchHistory} style={{ ...chipStyle(false), fontSize: 12 }}>🔄 Refresh</button>
          </div>

          {history.length === 0 ? (
            <div style={{ textAlign: 'center', color: '#9ca3af', padding: '40px 0' }}>
              No notifications sent yet
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {history.map(n => (
                <div key={n.id} style={{ border: '1px solid #e5e7eb', borderRadius: 10, padding: 14 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                    <div style={{ flex: 1 }}>
                      <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
                        <span style={{ fontWeight: 700, fontSize: 14, color: '#1a2e1a' }}>{n.title}</span>
                        <StatusBadge status={n.status} />
                      </div>
                      <div style={{ color: '#6b7280', fontSize: 13, marginTop: 4 }}>{n.body}</div>
                      <div style={{ color: '#9ca3af', fontSize: 11, marginTop: 6 }}>
                        → {n.target} · {n.type} · {new Date(n.created_at).toLocaleString()}
                      </div>
                      {n.error_message && (
                        <div style={{ color: '#dc2626', fontSize: 12, marginTop: 4 }}>Error: {n.error_message}</div>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
