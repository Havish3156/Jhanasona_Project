// app/api/banners/route.ts
import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { isAdmin } from '@/lib/auth';

export const dynamic = 'force-dynamic';

export async function GET() {
  return NextResponse.json({ success: true, data: await db.getBanners() });
}

export async function POST(req: NextRequest) {
  if (!isAdmin(req)) return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
  const body = await req.json();
  const banners = await db.getBanners();
  const banner = await db.createBanner({
    title: body.title || '',
    subtitle: body.subtitle || '',
    imageUrl: body.imageUrl || '',
    ctaText: body.ctaText || 'Shop Now',
    ctaLink: body.ctaLink || '/store',
    order: Number(body.order || banners.length + 1),
    active: body.active ?? true,
    pushedToApp: false,
    pushedAt: null,
  });
  return NextResponse.json({ success: true, data: banner }, { status: 201 });
}
