// app/api/products/route.ts
import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { isAdmin } from '@/lib/auth';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const category = req.nextUrl.searchParams.get('category') || undefined;
  const products = await db.getProducts(category);
  return NextResponse.json({ success: true, data: products });
}

export async function POST(req: NextRequest) {
  if (!isAdmin(req)) {
    return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
  }
  const body = await req.json();
  const product = await db.createProduct({
    name: body.name,
    description: body.description,
    price: Number(body.price),
    originalPrice: Number(body.originalPrice || 0),
    category: body.category,
    imageUrl: body.imageUrl,
    rating: Number(body.rating || 0),
    reviewCount: Number(body.reviewCount || 0),
    isEcoFriendly: body.isEcoFriendly ?? true,
    ecoLabel: body.ecoLabel || '',
    stock: Number(body.stock || 0),
  });
  return NextResponse.json({ success: true, data: product }, { status: 201 });
}
