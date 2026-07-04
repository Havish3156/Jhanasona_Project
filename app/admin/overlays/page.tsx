'use client';
// app/admin/overlays/page.tsx
// Product Offer Overlay Manager — create, preview, push overlays via FCM

import { useState, useEffect, useCallback } from 'react';
import { useRouter } from 'next/navigation';

// ─── Types ─────────────────────────────────────────────────────────────────────
interface ProductOverlay {
  id: string;
  title: string;
  subtitle: string | null;
  badge_text: string | null;
  cta_text: string;
  cta_url: string | null;
  image_url: string | null;
  bg_color: string;
  accent_color: string;
  target_type: 'all_users' | 'topic' | 'specific_user';
  user_email: string | null;
  topic: string | null;
  expires_at: string | null;
  status: 'draft' | 'pushed';
  pushed_at: string | null;
  created_at: string;
}

type TabType = 'list' | 'create';

const PRESET_THEMES = [
  { label: 'Forest', bg: '#2D4B3E', accent: '#EAE4DB' },
  { label: 'Golden', bg: '#7B5E2A', accent: '#F5E6C8' },
  { label: 'Ocean', bg: '#1A3A5C', accent: '#C8E6F5' },
  { label: 'Berry', bg: '#5C1A3A', accent: '#F5C8E6' },
  { label: 'Slate', bg: '#2A3A4B', accent: '#D4E8F5' },
];

const TOPICS = ['all_users', 'premium_users', 'eco_warriors', 'tree_adopters', 'offers'];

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

function Toast({ message, type, onClose }: { message: string; type: 'success' | 'error' | 'info'; onClose: () => void }) {
  useEffect(() => { const t = setTimeout(onClose, 4000); return () => clearTimeout(t); }, [onClose]);
  const bg = type === 'success' ? '#22c55e' : type === 'error' ? '#ef4444' : '#3b82f6';
  return (
    <div style={{ position: 'fixed', top: 20, right: 20, zIndex: 9999, background: bg, color: '#fff', padding: '12px 20px', borderRadius: 10, maxWidth: 360, fontSize: 14, fontWeight: 500, boxShadow: '0 4px 20px rgba(0,0,0,0.2)' }}>
      {type === 'success' ? '✅' : type === 'error' ? '❌' : 'ℹ️'} {message}
    </div>
  );
}

// Live phone mockup preview
function OverlayPreview({ title, subtitle, badgeText, ctaText, bgColor, accentColor, imageUrl }: {
  title: string; subtitle: string; badgeText: string; ctaText: string;
  bgColor: string; accentColor: string; imageUrl: string;
}) {
  return (
    <div style={{ position: 'relative', width: 220, margin: '0 auto' }}>
      {/* Phone shell */}
      <div style={{ background: '#1a1a1a', borderRadius: 36, padding: '12px 8px', boxShadow: '0 8px 32px rgba(0,0,0,0.4)' }}>
        <div style={{ background: '#000', borderRadius: 28, overflow: 'hidden', position: 'relative' }}>
          {/* Dimmed screen */}
          <div style={{ background: '#222', height: 380, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            {/* Overlay card */}
            <div style={{ background: bgColor, borderRadius: 20, padding: '20px 16px', width: 170, margin: '0 8px' }}>
              {/* Badge + close row */}
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                {badgeText
                  ? <span style={{ background: accentColor, color: bgColor, fontSize: 9, fontWeight: 700, padding: '3px 8px', borderRadius: 12 }}>{badgeText}</span>
                  : <span />}
                <span style={{ color: '#ffffff99', fontSize: 12 }}>✕</span>
              </div>
              {/* Image placeholder */}
              {imageUrl && (
                <div style={{ background: '#ffffff22', borderRadius: 10, height: 70, marginBottom: 10, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 20 }}>🖼️</div>
              )}
              {/* Title */}
              <div style={{ color: '#fff', fontWeight: 700, fontSize: 13, marginBottom: 6, lineHeight: 1.3 }}>
                {title || 'Your offer title here'}
              </div>
              {/* Subtitle */}
              {subtitle && (
                <div style={{ color: '#ffffffbb', fontSize: 10, marginBottom: 12, lineHeight: 1.4 }}>{subtitle}</div>
              )}
              {/* CTA */}
              <div style={{ background: accentColor, color: bgColor, borderRadius: 10, padding: '8px 0', textAlign: 'center', fontSize: 11, fontWeight: 700 }}>
                {ctaText || 'Shop Now'}
              </div>
              <div style={{ color: '#ffffff66', fontSize: 9, textAlign: 'center', marginTop: 8 }}>Maybe later</div>
            </div>
          </div>
        </div>
      </div>
      <div style={{ textAlign: 'center', marginTop: 10, fontSize: 12, color: '#6b7280', fontWeight: 500 }}>Live preview</div>
    </div>
  );
}

// ─── Main Page ─────────────────────────────────────────────────────────────────
export default function OverlaysPage() {
  const { token } = useAdmin();
  const [tab, setTab] = useState<TabType>('list');
  const [overlays, setOverlays] = useState<ProductOverlay[]>([]);
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' | 'info' } | null>(null);
  const [saving, setSaving] = useState(false);
  const [pushingId, setPushingId] = useState<string | null>(null);
  const [editTarget, setEditTarget] = useState<ProductOverlay | null>(null);

  // Form state
  const [title,       setTitle]       = useState('');
  const [subtitle,    setSubtitle]    = useState('');
  const [badgeText,   setBadgeText]   = useState('');
  const [ctaText,     setCtaText]     = useState('Shop Now');
  const [ctaUrl,      setCtaUrl]      = useState('');
  const [imageUrl,    setImageUrl]    = useState('');
  const [bgColor,     setBgColor]     = useState('#2D4B3E');
  const [accentColor, setAccentColor] = useState('#EAE4DB');
  const [targetType,  setTargetType]  = useState<'all_users' | 'topic' | 'specific_user'>('all_users');
  const [userEmail,   setUserEmail]   = useState('');
  const [topic,       setTopic]       = useState('all_users');
  const [expiresAt,   setExpiresAt]   = useState('');

  const showToast = useCallback((msg: string, type: 'success' | 'error' | 'info' = 'success') => setToast({ message: msg, type }), []);
  const authH = useCallback(() => ({ 'Content-Type': 'application/json', Authorization: `Bearer ${token}` }), [token]);

  const fetchOverlays = useCallback(async () => {
    if (!token) return;
    try {
      const res  = await fetch('/api/overlays', { headers: authH() });
      const data = await res.json();
      if (data.success) setOverlays(data.data);
    } catch { /* silent */ }
  }, [token, authH]);

  useEffect(() => { fetchOverlays(); }, [fetchOverlays]);

  const resetForm = () => {
    setTitle(''); setSubtitle(''); setBadgeText(''); setCtaText('Shop Now');
    setCtaUrl(''); setImageUrl(''); setBgColor('#2D4B3E'); setAccentColor('#EAE4DB');
    setTargetType('all_users'); setUserEmail(''); setTopic('all_users'); setExpiresAt('');
    setEditTarget(null);
  };

  const loadForEdit = (o: ProductOverlay) => {
    setEditTarget(o);
    setTitle(o.title); setSubtitle(o.subtitle || ''); setBadgeText(o.badge_text || '');
    setCtaText(o.cta_text); setCtaUrl(o.cta_url || ''); setImageUrl(o.image_url || '');
    setBgColor(o.bg_color); setAccentColor(o.accent_color);
    setTargetType(o.target_type); setUserEmail(o.user_email || '');
    setTopic(o.topic || 'all_users');
    setExpiresAt(o.expires_at ? o.expires_at.slice(0, 16) : '');
    setTab('create');
  };

  const handleSave = async () => {
    if (!title.trim()) { showToast('Title is required', 'error'); return; }
    setSaving(true);
    const body = {
      title: title.trim(), subtitle: subtitle.trim() || null,
      badge_text: badgeText.trim() || null, cta_text: ctaText.trim() || 'Shop Now',
      cta_url: ctaUrl.trim() || null, image_url: imageUrl.trim() || null,
      bg_color: bgColor, accent_color: accentColor, target_type: targetType,
      user_email: targetType === 'specific_user' ? userEmail.trim() : null,
      topic: targetType === 'topic' ? topic : null,
      expires_at: expiresAt ? new Date(expiresAt).toISOString() : null,
    };

    try {
      const isEdit = !!editTarget;
      const res = await fetch(isEdit ? `/api/overlays/${editTarget!.id}` : '/api/overlays', {
        method: isEdit ? 'PATCH' : 'POST',
        headers: authH(),
        body: JSON.stringify(body),
      });
      const data = await res.json();
      if (data.success) {
        showToast(isEdit ? 'Overlay updated!' : 'Overlay created!');
        resetForm();
        setTab('list');
        fetchOverlays();
      } else {
        showToast(data.error || 'Save failed', 'error');
      }
    } catch { showToast('Network error', 'error'); }
    finally   { setSaving(false); }
  };

  const handlePush = async (id: string) => {
    if (!confirm('Push this overlay to users now via FCM?')) return;
    setPushingId(id);
    try {
      const res  = await fetch(`/api/overlays/${id}/push`, { method: 'POST', headers: authH() });
      const data = await res.json();
      if (data.success) { showToast('Overlay pushed successfully!'); fetchOverlays(); }
      else showToast(data.error || 'Push failed', 'error');
    } catch { showToast('Network error', 'error'); }
    finally   { setPushingId(null); }
  };

  const handleDelete = async (id: string) => {
    if (!confirm('Delete this overlay?')) return;
    await fetch(`/api/overlays/${id}`, { method: 'DELETE', headers: authH() });
    showToast('Deleted'); fetchOverlays();
  };

  if (!token) return null;

  // ─── Styles ────────────────────────────────────────────────────────────────
  const inp: React.CSSProperties = {
    width: '100%', padding: '10px 14px', borderRadius: 8,
    border: '1.5px solid #d1fae5', background: '#f0fdf4',
    fontSize: 14, color: '#1a2e1a', outline: 'none', boxSizing: 'border-box',
  };
  const lbl: React.CSSProperties = { display: 'block', fontSize: 13, fontWeight: 600, color: '#166534', marginBottom: 6 };
  const card: React.CSSProperties = { background: '#fff', borderRadius: 14, padding: 24, boxShadow: '0 2px 12px rgba(0,0,0,0.07)', marginBottom: 16 };
  const chip = (active: boolean): React.CSSProperties => ({
    padding: '7px 18px', borderRadius: 20, border: '1.5px solid',
    borderColor: active ? '#16a34a' : '#d1fae5',
    background: active ? '#16a34a' : '#f0fdf4',
    color: active ? '#fff' : '#166534',
    cursor: 'pointer', fontSize: 13, fontWeight: 600,
  });

  return (
    <div style={{ minHeight: '100vh', background: '#f9fafb', padding: '32px 24px', maxWidth: 1100, margin: '0 auto' }}>
      {toast && <Toast message={toast.message} type={toast.type} onClose={() => setToast(null)} />}

      {/* Header */}
      <div style={{ marginBottom: 28 }}>
        <h1 style={{ fontSize: 26, fontWeight: 800, color: '#1a2e1a', margin: 0 }}>🎯 Product Offer Overlays</h1>
        <p style={{ color: '#5a7a5a', fontSize: 14, marginTop: 6 }}>
          Create full-screen promotional overlays pushed to the app via Firebase
        </p>
      </div>

      {/* Tabs */}
      <div style={{ display: 'flex', gap: 8, marginBottom: 24 }}>
        <button onClick={() => { setTab('list'); resetForm(); }} style={chip(tab === 'list')}>📋 All Overlays</button>
        <button onClick={() => { resetForm(); setTab('create'); }} style={chip(tab === 'create')}>
          {editTarget ? '✏️ Edit Overlay' : '✨ New Overlay'}
        </button>
      </div>

      {/* ── LIST TAB ── */}
      {tab === 'list' && (
        <div>
          {overlays.length === 0 ? (
            <div style={{ ...card, textAlign: 'center', color: '#9ca3af', padding: '60px 0' }}>
              No overlays yet. Click "New Overlay" to create one.
            </div>
          ) : (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(320px, 1fr))', gap: 16 }}>
              {overlays.map(o => (
                <div key={o.id} style={{ ...card, borderTop: `4px solid ${o.bg_color}`, marginBottom: 0 }}>
                  {/* Color swatch */}
                  <div style={{ display: 'flex', gap: 8, alignItems: 'center', marginBottom: 12 }}>
                    <div style={{ width: 32, height: 32, borderRadius: 8, background: o.bg_color, border: '1px solid #e5e7eb' }} />
                    <div style={{ width: 32, height: 32, borderRadius: 8, background: o.accent_color, border: '1px solid #e5e7eb' }} />
                    <span style={{
                      marginLeft: 'auto', padding: '2px 10px', borderRadius: 20, fontSize: 12, fontWeight: 600,
                      background: o.status === 'pushed' ? '#dcfce7' : '#fef3c7',
                      color: o.status === 'pushed' ? '#16a34a' : '#d97706',
                    }}>
                      {o.status === 'pushed' ? '✅ Pushed' : '📝 Draft'}
                    </span>
                  </div>

                  <div style={{ fontWeight: 700, fontSize: 16, color: '#1a2e1a', marginBottom: 4 }}>{o.title}</div>
                  {o.subtitle && <div style={{ color: '#6b7280', fontSize: 13, marginBottom: 8 }}>{o.subtitle}</div>}

                  <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 12 }}>
                    {o.badge_text && (
                      <span style={{ background: '#f0fdf4', color: '#166534', padding: '2px 8px', borderRadius: 12, fontSize: 12 }}>
                        🏷️ {o.badge_text}
                      </span>
                    )}
                    <span style={{ background: '#f0fdf4', color: '#166534', padding: '2px 8px', borderRadius: 12, fontSize: 12 }}>
                      {o.target_type === 'specific_user' ? `👤 ${o.user_email}` : o.target_type === 'topic' ? `🏷️ ${o.topic}` : '📢 All Users'}
                    </span>
                  </div>

                  {o.pushed_at && (
                    <div style={{ color: '#9ca3af', fontSize: 11, marginBottom: 12 }}>
                      Last pushed: {new Date(o.pushed_at).toLocaleString()}
                    </div>
                  )}

                  <div style={{ display: 'flex', gap: 8 }}>
                    <button
                      onClick={() => handlePush(o.id)}
                      disabled={pushingId === o.id}
                      style={{
                        flex: 1, padding: '9px 0', borderRadius: 8, border: 'none',
                        background: pushingId === o.id ? '#9ca3af' : '#16a34a',
                        color: '#fff', fontWeight: 700, fontSize: 13, cursor: 'pointer',
                      }}
                    >
                      {pushingId === o.id ? '⏳ Pushing...' : '🚀 Push Now'}
                    </button>
                    <button
                      onClick={() => loadForEdit(o)}
                      style={{ padding: '9px 14px', borderRadius: 8, border: '1.5px solid #d1fae5', background: '#f0fdf4', color: '#166534', fontWeight: 600, fontSize: 13, cursor: 'pointer' }}
                    >
                      ✏️
                    </button>
                    <button
                      onClick={() => handleDelete(o.id)}
                      style={{ padding: '9px 14px', borderRadius: 8, border: '1.5px solid #fca5a5', background: '#fee2e2', color: '#dc2626', fontWeight: 600, fontSize: 13, cursor: 'pointer' }}
                    >
                      🗑️
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* ── CREATE / EDIT TAB ── */}
      {tab === 'create' && (
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 260px', gap: 24, alignItems: 'start' }}>

          {/* Form */}
          <div style={card}>
            <h2 style={{ fontSize: 18, fontWeight: 700, color: '#1a2e1a', marginTop: 0, marginBottom: 24 }}>
              {editTarget ? 'Edit Overlay' : 'Create New Overlay'}
            </h2>

            {/* Title */}
            <div style={{ marginBottom: 16 }}>
              <label style={lbl}>Title *</label>
              <input style={inp} value={title} onChange={e => setTitle(e.target.value)} placeholder="e.g. Weekend Special — 20% Off!" maxLength={80} />
            </div>

            {/* Subtitle */}
            <div style={{ marginBottom: 16 }}>
              <label style={lbl}>Subtitle</label>
              <textarea style={{ ...inp, minHeight: 72, resize: 'vertical' } as React.CSSProperties}
                value={subtitle} onChange={e => setSubtitle(e.target.value)}
                placeholder="e.g. Limited time offer on all eco-products" maxLength={200} />
            </div>

            {/* Badge + CTA row */}
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12, marginBottom: 16 }}>
              <div>
                <label style={lbl}>Badge text</label>
                <input style={inp} value={badgeText} onChange={e => setBadgeText(e.target.value)} placeholder="e.g. LIMITED TIME" maxLength={30} />
              </div>
              <div>
                <label style={lbl}>CTA button text</label>
                <input style={inp} value={ctaText} onChange={e => setCtaText(e.target.value)} placeholder="Shop Now" maxLength={30} />
              </div>
            </div>

            {/* CTA URL */}
            <div style={{ marginBottom: 16 }}>
              <label style={lbl}>CTA URL (optional)</label>
              <input style={inp} value={ctaUrl} onChange={e => setCtaUrl(e.target.value)} placeholder="https://jhanasona.com/shop/offers" type="url" />
            </div>

            {/* Image URL */}
            <div style={{ marginBottom: 16 }}>
              <label style={lbl}>Product image URL (optional)</label>
              <input style={inp} value={imageUrl} onChange={e => setImageUrl(e.target.value)} placeholder="https://..." type="url" />
            </div>

            {/* Color themes */}
            <div style={{ marginBottom: 16 }}>
              <label style={lbl}>Theme</label>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 12 }}>
                {PRESET_THEMES.map(t => (
                  <button
                    key={t.label}
                    onClick={() => { setBgColor(t.bg); setAccentColor(t.accent); }}
                    style={{
                      display: 'flex', alignItems: 'center', gap: 6, padding: '6px 12px', borderRadius: 20,
                      border: bgColor === t.bg ? '2px solid #16a34a' : '1.5px solid #d1fae5',
                      background: '#fff', cursor: 'pointer', fontSize: 12, fontWeight: 600, color: '#166534',
                    }}
                  >
                    <span style={{ width: 12, height: 12, borderRadius: '50%', background: t.bg, display: 'inline-block' }} />
                    {t.label}
                  </button>
                ))}
              </div>
              <div style={{ display: 'flex', gap: 12 }}>
                <div style={{ flex: 1 }}>
                  <label style={{ ...lbl, fontSize: 11 }}>Background</label>
                  <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                    <input type="color" value={bgColor} onChange={e => setBgColor(e.target.value)}
                      style={{ width: 36, height: 36, borderRadius: 8, border: '1px solid #d1fae5', cursor: 'pointer', padding: 2 }} />
                    <input style={{ ...inp, flex: 1 }} value={bgColor} onChange={e => setBgColor(e.target.value)} />
                  </div>
                </div>
                <div style={{ flex: 1 }}>
                  <label style={{ ...lbl, fontSize: 11 }}>Accent / CTA</label>
                  <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                    <input type="color" value={accentColor} onChange={e => setAccentColor(e.target.value)}
                      style={{ width: 36, height: 36, borderRadius: 8, border: '1px solid #d1fae5', cursor: 'pointer', padding: 2 }} />
                    <input style={{ ...inp, flex: 1 }} value={accentColor} onChange={e => setAccentColor(e.target.value)} />
                  </div>
                </div>
              </div>
            </div>

            {/* Target */}
            <div style={{ marginBottom: 16 }}>
              <label style={lbl}>Send to</label>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 10 }}>
                {[['all_users', '📢 All Users'], ['topic', '🏷️ Topic'], ['specific_user', '👤 User']].map(([v, l]) => (
                  <button key={v} onClick={() => setTargetType(v as any)} style={chip(targetType === v)}>{l}</button>
                ))}
              </div>
              {targetType === 'specific_user' && (
                <input style={inp} type="email" value={userEmail} onChange={e => setUserEmail(e.target.value)} placeholder="user@example.com" />
              )}
              {targetType === 'topic' && (
                <select style={inp} value={topic} onChange={e => setTopic(e.target.value)}>
                  {TOPICS.map(t => <option key={t} value={t}>{t}</option>)}
                </select>
              )}
            </div>

            {/* Expires at */}
            <div style={{ marginBottom: 24 }}>
              <label style={lbl}>Offer expires (optional)</label>
              <input style={inp} type="datetime-local" value={expiresAt} onChange={e => setExpiresAt(e.target.value)} />
              <div style={{ fontSize: 11, color: '#9ca3af', marginTop: 4 }}>
                If set, the overlay won't display after this date/time on devices.
              </div>
            </div>

            <div style={{ display: 'flex', gap: 12 }}>
              <button onClick={handleSave} disabled={saving} style={{
                flex: 1, padding: 14, borderRadius: 10, border: 'none',
                background: saving ? '#9ca3af' : '#16a34a',
                color: '#fff', fontSize: 15, fontWeight: 700, cursor: saving ? 'not-allowed' : 'pointer',
              }}>
                {saving ? '⏳ Saving...' : editTarget ? '💾 Update Overlay' : '✨ Save Overlay'}
              </button>
              <button onClick={() => { resetForm(); setTab('list'); }} style={{
                padding: '14px 20px', borderRadius: 10, border: '1.5px solid #d1fae5',
                background: '#f0fdf4', color: '#166534', fontSize: 14, fontWeight: 600, cursor: 'pointer',
              }}>
                Cancel
              </button>
            </div>
          </div>

          {/* Live Preview */}
          <div style={card}>
            <h3 style={{ fontSize: 14, fontWeight: 700, color: '#1a2e1a', marginTop: 0, marginBottom: 16, textAlign: 'center' }}>
              📱 Live Preview
            </h3>
            <OverlayPreview
              title={title} subtitle={subtitle} badgeText={badgeText}
              ctaText={ctaText} bgColor={bgColor} accentColor={accentColor} imageUrl={imageUrl}
            />
            <div style={{ marginTop: 16, padding: '10px 14px', background: '#f0fdf4', borderRadius: 8 }}>
              <div style={{ fontSize: 11, fontWeight: 600, color: '#166534', marginBottom: 4 }}>FCM data payload</div>
              <div style={{ fontFamily: 'monospace', fontSize: 10, color: '#374151', wordBreak: 'break-all' }}>
                type: "overlay"<br />
                overlay_data: {'{'} id, title, bg_color, ... {'}'}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
