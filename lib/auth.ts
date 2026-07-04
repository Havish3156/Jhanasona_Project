// lib/auth.ts
import jwt from 'jsonwebtoken';
import { NextRequest } from 'next/server';

const SECRET = process.env.JWT_SECRET || 'jhanasona-secret-key-change-in-production';

export function signToken(payload: object): string {
  return jwt.sign(payload, SECRET, { expiresIn: '7d' });
}

export function verifyToken(token: string): { id: string; email: string; role: string } | null {
  try {
    return jwt.verify(token, SECRET) as { id: string; email: string; role: string };
  } catch {
    return null;
  }
}

export function getAuthUser(req: NextRequest) {
  const header = req.headers.get('authorization');
  const cookie = req.cookies.get('token')?.value;
  const token = header?.startsWith('Bearer ') ? header.slice(7) : cookie;
  if (!token) return null;
  return verifyToken(token);
}

export function isAdmin(req: NextRequest): boolean {
  const user = getAuthUser(req);
  return user?.role === 'admin';
}
