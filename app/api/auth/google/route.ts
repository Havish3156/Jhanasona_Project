// app/api/auth/google/route.ts
import { NextRequest, NextResponse } from 'next/server';
import { OAuth2Client } from 'google-auth-library';
import { db } from '@/lib/db';
import { signToken } from '@/lib/auth';

const googleClient = new OAuth2Client(process.env.GOOGLE_CLIENT_ID);

export async function POST(req: NextRequest) {
  try {
    const { idToken } = await req.json();
    if (!idToken) {
      return NextResponse.json({ success: false, error: 'Google ID token is required.' }, { status: 400 });
    }

    // Verify token with Google
    let payload: any;
    try {
      const ticket = await googleClient.verifyIdToken({
        idToken,
        audience: process.env.GOOGLE_CLIENT_ID,
      });
      payload = ticket.getPayload();
    } catch {
      return NextResponse.json({ success: false, error: 'Invalid Google token.' }, { status: 401 });
    }

    const { sub: googleId, email, name, picture } = payload;
    if (!email) {
      return NextResponse.json({ success: false, error: 'Google account has no email.' }, { status: 400 });
    }

    // Upsert: find existing user or create new one
    let user = await db.getUserByEmail(email.toLowerCase());
    if (!user) {
      user = await db.createUser({
        name: name || email.split('@')[0],
        email: email.toLowerCase(),
        passwordHash: null,       // Google users have no password
        role: 'user',
        provider: 'google',
        googleId,
        avatarUrl: picture || null,
        phoneNumber: null,
      });
    } else if (!user.googleId) {
      // Link Google to an existing local account
      await db.updateUserGoogleId(user.id, googleId, picture || null);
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
    console.error('[google-auth]', err);
    return NextResponse.json({ success: false, error: 'Google sign-in failed. Please try again.' }, { status: 500 });
  }
}
