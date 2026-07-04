'use client';
// app/login/page.tsx — JhanaSona Admin · Sign In & Sign Up
// Replaces the old single-form login with:
//   • Tab switcher (Sign In / Create Account)
//   • Google Sign-In on both tabs
//   • Phone number field required on Sign Up (non-Google accounts)
//   • Password visibility toggle
// Branding kept identical to existing admin design (green gradient, white card)

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';

declare global { interface Window { google: any; } }

export default function LoginPage() {
  const router  = useRouter();
  const [tab, setTab]         = useState<'signin' | 'signup'>('signin');
  const [loading, setLoading] = useState(false);
  const [error, setError]     = useState('');
  const [showPw, setShowPw]   = useState(false);

  // Sign-in fields
  const [siEmail, setSiEmail]       = useState('');
  const [siPassword, setSiPassword] = useState('');

  // Sign-up fields
  const [suName, setSuName]         = useState('');
  const [suEmail, setSuEmail]       = useState('');
  const [suPhone, setSuPhone]       = useState('');
  const [suPassword, setSuPassword] = useState('');

  // Load Google SDK
  useEffect(() => {
    const script = document.createElement('script');
    script.src = 'https://accounts.google.com/gsi/client';
    script.async = true;
    document.head.appendChild(script);
    return () => { document.head.removeChild(script); };
  }, []);

  const GOOGLE_CLIENT_ID = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID || '';

  // ── Helpers ──────────────────────────────────────────────────────────────
  const post = async (url: string, body: object) => {
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    return res.json();
  };

  const onAuthSuccess = (data: any) => {
    if (!data.success) { setError(data.error || 'Something went wrong.'); return; }
    if (tab === 'signin' && data.data?.role !== 'admin') {
      setError('Access denied. Admin account required.');
      return;
    }
    localStorage.setItem('admin_token', data.token);
    localStorage.setItem('admin_user', JSON.stringify(data.data));
    router.push('/admin');
  };

  // ── Sign In ───────────────────────────────────────────────────────────────
  const handleSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!siEmail || !siPassword) { setError('Please enter your email and password.'); return; }
    setLoading(true);
    try { onAuthSuccess(await post('/api/auth/login', { email: siEmail, password: siPassword })); }
    catch { setError('Connection error. Please try again.'); }
    finally { setLoading(false); }
  };

  // ── Sign Up ───────────────────────────────────────────────────────────────
  const handleSignUp = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!suEmail || !suPassword || !suPhone) {
      setError('Email, phone number and password are all required.');
      return;
    }
    if (!suPhone.replace(/\s/g, '').match(/^\+?[1-9]\d{7,14}$/)) {
      setError('Enter a valid phone number including country code (e.g. +91 98765 43210).');
      return;
    }
    if (suPassword.length < 8) { setError('Password must be at least 8 characters.'); return; }
    setLoading(true);
    try { onAuthSuccess(await post('/api/auth/register', { name: suName, email: suEmail, password: suPassword, phoneNumber: suPhone })); }
    catch { setError('Connection error. Please try again.'); }
    finally { setLoading(false); }
  };

  // ── Google ────────────────────────────────────────────────────────────────
  const handleGoogle = () => {
    if (!GOOGLE_CLIENT_ID || GOOGLE_CLIENT_ID.startsWith('YOUR_')) {
      setError('Google Sign-In is not configured yet. Add GOOGLE_CLIENT_ID to .env.local.');
      return;
    }
    if (!window.google) { setError('Google SDK is still loading. Please wait a moment.'); return; }
    window.google.accounts.id.initialize({
      client_id: GOOGLE_CLIENT_ID,
      callback: async ({ credential }: { credential: string }) => {
        setLoading(true);
        setError('');
        try { onAuthSuccess(await post('/api/auth/google', { idToken: credential })); }
        catch { setError('Google sign-in failed.'); }
        finally { setLoading(false); }
      },
    });
    window.google.accounts.id.prompt((notification: any) => {
      if (notification.isNotDisplayed() || notification.isSkippedMoment()) {
        // Fallback: show Google popup
        window.google.accounts.id.renderButton(
          document.getElementById('google-btn-container'),
          { theme: 'outline', size: 'large', width: 360 }
        );
      }
    });
  };

  // ── Styles ────────────────────────────────────────────────────────────────
  const inputStyle: React.CSSProperties = {
    width: '100%', padding: '0.75rem 1rem',
    border: '1.5px solid #dce8dc', borderRadius: 10,
    fontFamily: 'inherit', fontSize: '0.9rem',
    outline: 'none', color: '#1c2b1e', boxSizing: 'border-box',
    background: '#fff',
  };
  const labelStyle: React.CSSProperties = {
    display: 'block', fontSize: '0.8rem',
    fontWeight: 600, color: '#1c2b1e', marginBottom: '0.35rem',
  };
  const primaryBtn: React.CSSProperties = {
    width: '100%', padding: '0.9rem',
    background: loading ? '#6aab8a' : '#2d6a4f',
    color: '#fff', border: 'none', borderRadius: 12,
    fontFamily: 'inherit', fontSize: '0.95rem', fontWeight: 600,
    cursor: loading ? 'not-allowed' : 'pointer',
    transition: 'background 0.2s', marginTop: '0.5rem',
  };

  return (
    <div style={{
      minHeight: '100vh',
      background: 'linear-gradient(145deg, #0f2318 0%, #1a3a2a 45%, #2d6a4f 100%)',
      display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '1.5rem',
    }}>
      <div style={{ width: '100%', maxWidth: 420 }}>

        {/* Logo */}
        <div style={{ textAlign: 'center', marginBottom: '1.75rem' }}>
          <div style={{ fontSize: '2.8rem', marginBottom: '0.4rem' }}>🌿</div>
          <h1 style={{ fontFamily: 'var(--font-display)', fontSize: '2rem', color: '#fff', fontWeight: 700, letterSpacing: '-0.02em', margin: 0 }}>
            Jhana<span style={{ color: '#d4a843' }}>Sona</span>
          </h1>
          <p style={{ color: 'rgba(255,255,255,0.5)', fontSize: '0.82rem', marginTop: '0.25rem' }}>Admin Panel</p>
        </div>

        {/* Card */}
        <div style={{ background: '#fff', borderRadius: 20, padding: '2rem', boxShadow: '0 24px 64px rgba(0,0,0,0.3)' }}>

          {/* Tab switcher */}
          <div style={{ display: 'flex', background: '#f0f7f2', borderRadius: 12, padding: 4, marginBottom: '1.5rem' }}>
            {(['signin', 'signup'] as const).map(t => (
              <button key={t} onClick={() => { setTab(t); setError(''); setShowPw(false); }} style={{
                flex: 1, padding: '8px', border: 'none', borderRadius: 9,
                background: tab === t ? '#2d6a4f' : 'transparent',
                color: tab === t ? '#fff' : '#4a5e50',
                fontWeight: 600, fontSize: '0.88rem', cursor: 'pointer',
                transition: 'all 0.18s',
              }}>
                {t === 'signin' ? 'Sign In' : 'Create Account'}
              </button>
            ))}
          </div>

          {/* Error */}
          {error && (
            <div style={{ background: '#fef2f2', color: '#991b1b', border: '1px solid #fecaca', borderRadius: 8, padding: '0.7rem 1rem', fontSize: '0.84rem', marginBottom: '1rem' }}>
              {error}
            </div>
          )}

          {/* Google button */}
          <button onClick={handleGoogle} disabled={loading} style={{
            width: '100%', padding: '0.75rem', marginBottom: '0.5rem',
            background: '#fff', color: '#1f1f1f',
            border: '1.5px solid #dce8dc', borderRadius: 12,
            fontFamily: 'inherit', fontSize: '0.9rem', fontWeight: 600,
            cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 10,
          }}>
            <svg width="18" height="18" viewBox="0 0 18 18">
              <path fill="#4285F4" d="M17.64 9.2c0-.637-.057-1.251-.164-1.84H9v3.481h4.844a4.14 4.14 0 0 1-1.796 2.716v2.259h2.908C16.657 14.013 17.64 11.71 17.64 9.2Z"/>
              <path fill="#34A853" d="M9 18c2.43 0 4.467-.806 5.956-2.18l-2.908-2.259c-.806.54-1.837.86-3.048.86-2.344 0-4.328-1.584-5.036-3.711H.957v2.332A8.997 8.997 0 0 0 9 18Z"/>
              <path fill="#FBBC05" d="M3.964 10.71A5.41 5.41 0 0 1 3.682 9c0-.593.102-1.17.282-1.71V4.958H.957A8.996 8.996 0 0 0 0 9c0 1.452.348 2.827.957 4.042l3.007-2.332Z"/>
              <path fill="#EA4335" d="M9 3.58c1.321 0 2.508.454 3.44 1.345l2.582-2.58C13.463.891 11.426 0 9 0A8.997 8.997 0 0 0 .957 4.958L3.964 6.29C4.672 4.163 6.656 3.58 9 3.58Z"/>
            </svg>
            {tab === 'signin' ? 'Continue with Google' : 'Sign up with Google'}
          </button>
          <div id="google-btn-container" style={{ marginBottom: '0.25rem' }} />

          {/* Divider */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, margin: '1rem 0', color: '#9CA3AF', fontSize: '0.75rem' }}>
            <div style={{ flex: 1, height: 1, background: '#e5e7eb' }} />
            <span>or {tab === 'signin' ? 'sign in' : 'sign up'} with email</span>
            <div style={{ flex: 1, height: 1, background: '#e5e7eb' }} />
          </div>

          {/* ── SIGN IN FORM ── */}
          {tab === 'signin' && (
            <form onSubmit={handleSignIn}>
              <div style={{ marginBottom: '1rem' }}>
                <label style={labelStyle}>Email Address</label>
                <input type="email" required autoFocus value={siEmail}
                  onChange={e => setSiEmail(e.target.value)}
                  placeholder="admin@jhanasona.com" style={inputStyle}
                  onFocus={e => e.currentTarget.style.borderColor = '#2d6a4f'}
                  onBlur={e => e.currentTarget.style.borderColor = '#dce8dc'} />
              </div>
              <div style={{ marginBottom: '1.25rem' }}>
                <label style={labelStyle}>Password</label>
                <div style={{ position: 'relative' }}>
                  <input type={showPw ? 'text' : 'password'} required value={siPassword}
                    onChange={e => setSiPassword(e.target.value)}
                    placeholder="••••••••" style={{ ...inputStyle, paddingRight: '3rem' }}
                    onFocus={e => e.currentTarget.style.borderColor = '#2d6a4f'}
                    onBlur={e => e.currentTarget.style.borderColor = '#dce8dc'} />
                  <button type="button" onClick={() => setShowPw(!showPw)} style={{
                    position: 'absolute', right: 12, top: '50%', transform: 'translateY(-50%)',
                    background: 'none', border: 'none', cursor: 'pointer', color: '#6B7280', fontSize: '0.75rem', fontWeight: 600,
                  }}>{showPw ? 'Hide' : 'Show'}</button>
                </div>
              </div>
              <button type="submit" disabled={loading} style={primaryBtn}>
                {loading ? 'Signing in…' : 'Sign In →'}
              </button>
            </form>
          )}

          {/* ── SIGN UP FORM ── */}
          {tab === 'signup' && (
            <form onSubmit={handleSignUp}>
              <div style={{ marginBottom: '1rem' }}>
                <label style={labelStyle}>Full Name <span style={{ color: '#9CA3AF', fontWeight: 400 }}>(optional)</span></label>
                <input type="text" value={suName} onChange={e => setSuName(e.target.value)}
                  placeholder="Your Name" style={inputStyle}
                  onFocus={e => e.currentTarget.style.borderColor = '#2d6a4f'}
                  onBlur={e => e.currentTarget.style.borderColor = '#dce8dc'} />
              </div>
              <div style={{ marginBottom: '1rem' }}>
                <label style={labelStyle}>Email Address *</label>
                <input type="email" required autoFocus value={suEmail}
                  onChange={e => setSuEmail(e.target.value)}
                  placeholder="you@example.com" style={inputStyle}
                  onFocus={e => e.currentTarget.style.borderColor = '#2d6a4f'}
                  onBlur={e => e.currentTarget.style.borderColor = '#dce8dc'} />
              </div>
              <div style={{ marginBottom: '1rem' }}>
                <label style={labelStyle}>Phone Number *</label>
                <input type="tel" required value={suPhone}
                  onChange={e => setSuPhone(e.target.value)}
                  placeholder="+91 98765 43210" style={inputStyle}
                  onFocus={e => e.currentTarget.style.borderColor = '#2d6a4f'}
                  onBlur={e => e.currentTarget.style.borderColor = '#dce8dc'} />
                <p style={{ fontSize: '0.75rem', color: '#6B7280', marginTop: 4, marginBottom: 0 }}>
                  Required for non-Google accounts. Include country code.
                </p>
              </div>
              <div style={{ marginBottom: '1.25rem' }}>
                <label style={labelStyle}>Password * <span style={{ color: '#9CA3AF', fontWeight: 400 }}>(min 8 chars)</span></label>
                <div style={{ position: 'relative' }}>
                  <input type={showPw ? 'text' : 'password'} required value={suPassword}
                    onChange={e => setSuPassword(e.target.value)}
                    placeholder="Min. 8 characters" style={{ ...inputStyle, paddingRight: '3rem' }}
                    onFocus={e => e.currentTarget.style.borderColor = '#2d6a4f'}
                    onBlur={e => e.currentTarget.style.borderColor = '#dce8dc'} />
                  <button type="button" onClick={() => setShowPw(!showPw)} style={{
                    position: 'absolute', right: 12, top: '50%', transform: 'translateY(-50%)',
                    background: 'none', border: 'none', cursor: 'pointer', color: '#6B7280', fontSize: '0.75rem', fontWeight: 600,
                  }}>{showPw ? 'Hide' : 'Show'}</button>
                </div>
              </div>
              <button type="submit" disabled={loading} style={primaryBtn}>
                {loading ? 'Creating account…' : 'Create Account →'}
              </button>
            </form>
          )}

          {/* Footer note */}
          <div style={{ marginTop: '1.25rem', padding: '0.75rem', background: '#f0faf4', borderRadius: 8, fontSize: '0.76rem', color: '#4a5e50', textAlign: 'center' }}>
            Default admin: <strong>admin@jhanasona.com</strong> · <strong>admin123</strong>
          </div>
        </div>
      </div>
    </div>
  );
}
