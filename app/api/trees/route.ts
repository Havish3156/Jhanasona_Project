// app/api/trees/route.ts
import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { isAdmin } from '@/lib/auth';

export const dynamic = 'force-dynamic';

export async function GET() {
  return NextResponse.json({ success: true, data: await db.getTrees() });
}

export async function POST(req: NextRequest) {
  if (!isAdmin(req)) return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
  const body = await req.json();
  const tree = await db.createTree({
    name: body.name,
    species: body.species,
    location: body.location,
    adoptionPrice: Number(body.adoptionPrice),
    description: body.description,
    age: Number(body.age),
    height: body.height,
    co2PerYear: Number(body.co2PerYear),
    imageUrl: body.imageUrl,
    isAdopted: false,
    adopterName: null,
    adopterEmail: null,
  });
  return NextResponse.json({ success: true, data: tree }, { status: 201 });
}
