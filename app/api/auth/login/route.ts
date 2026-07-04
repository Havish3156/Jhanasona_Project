// app/api/auth/login/route.ts
import { NextRequest, NextResponse } from 'next/server';
import crypto from 'crypto';
import { db } from '@/lib/db';
import { signToken } from '@/lib/auth';

// Supports both bcrypt hashes (new) and the existing sha256-hmac hashes (legacy)
async function verifyPassword(plain: string, storedHash: string): Promise<boolean> {
  // bcrypt hashes start with $2b$
  if (storedHash.startsWith('$2b$') || storedHash.startsWith('$2a$')) {
    const bcrypt = await import('bcrypt');
    return bcrypt.compare(plain, storedHash);
  }
  // legacy: sha256-hmac with static salt
  const hash = crypto.createHmac('sha256', 'jhanasona_static_salt').update(plain).digest('hex');
  return hash === storedHash;
}

export async function POST(req: NextRequest) {
  try {
    const { email, password } = await req.json();
    if (!email || !password) {
      return NextResponse.json({ success: false, error: 'Email and password required' }, { status: 400 });
    }

    const user = await db.getUserByEmail(email.toLowerCase().trim());
    if (!user || !user.passwordHash) {
      return NextResponse.json({ success: false, error: 'Invalid credentials' }, { status: 401 });
    }

    const valid = await verifyPassword(password, user.passwordHash);
    if (!valid) {
      return NextResponse.json({ success: false, error: 'Invalid credentials' }, { status: 401 });
    }

    const token = signToken({ id: user.id, email: user.email, role: user.role });
    const res = NextResponse.json({
      success: true,
      data: { id: user.id, name: user.name, email: user.email, role: user.role },
      token,
    });
    res.cookies.set('token', token, { httpOnly: true, maxAge: 60 * 60 * 24 * 7 });
    return res;
  } catch (err) {
    console.error('[login]', err);
    return NextResponse.json({ success: false, error: 'Login failed. Please try again.' }, { status: 500 });
  }
}
