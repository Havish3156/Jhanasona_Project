// app/api/auth/register/route.ts
import { NextRequest, NextResponse } from 'next/server';
import bcrypt from 'bcrypt';
import { db } from '@/lib/db';
import { signToken } from '@/lib/auth';

const PHONE_RE = /^\+?[1-9]\d{7,14}$/;

export async function POST(req: NextRequest) {
  try {
    const { name, email, password, phoneNumber } = await req.json();

    if (!email || !password) {
      return NextResponse.json({ success: false, error: 'Email and password are required.' }, { status: 400 });
    }
    if (!phoneNumber || !PHONE_RE.test(phoneNumber.replace(/\s/g, ''))) {
      return NextResponse.json({ success: false, error: 'A valid phone number is required (include country code, e.g. +91...).' }, { status: 400 });
    }
    if (password.length < 8) {
      return NextResponse.json({ success: false, error: 'Password must be at least 8 characters.' }, { status: 400 });
    }

    const existing = await db.getUserByEmail(email.toLowerCase().trim());
    if (existing) {
      return NextResponse.json({ success: false, error: 'An account with that email already exists.' }, { status: 409 });
    }

    const passwordHash = await bcrypt.hash(password, 12);
    const user = await db.createUser({
      name: name?.trim() || email.split('@')[0],
      email: email.toLowerCase().trim(),
      passwordHash,
      role: 'user',
      phoneNumber: phoneNumber.replace(/\s/g, ''),
      provider: 'local',
    });

    const token = signToken({ id: user.id, email: user.email, role: user.role });
    const res = NextResponse.json({
      success: true,
      data: { id: user.id, name: user.name, email: user.email, role: user.role },
      token,
    }, { status: 201 });
    res.cookies.set('token', token, { httpOnly: true, maxAge: 60 * 60 * 24 * 7 });
    return res;
  } catch (err) {
    console.error('[register]', err);
    return NextResponse.json({ success: false, error: 'Registration failed. Please try again.' }, { status: 500 });
  }
}
