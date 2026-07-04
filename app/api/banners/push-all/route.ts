// app/api/banners/push-all/route.ts
import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { isAdmin } from '@/lib/auth';

export async function POST(req: NextRequest) {
  if (!isAdmin(req)) return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
  const banners = await db.pushAllBannersToApp();
  return NextResponse.json({ success: true, data: banners });
}
