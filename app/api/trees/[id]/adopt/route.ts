// app/api/trees/[id]/adopt/route.ts
import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';

export async function POST(req: NextRequest, { params }: { params: { id: string } }) {
  const body = await req.json();
  const { name, email } = body;
  if (!name || !email) {
    return NextResponse.json({ success: false, error: 'Name and email required' }, { status: 400 });
  }
  const tree = await db.adoptTree(params.id, name, email);
  if (!tree) {
    return NextResponse.json({ success: false, error: 'Tree not found or already adopted' }, { status: 400 });
  }
  return NextResponse.json({ success: true, data: tree, message: 'Tree adopted successfully!' });
}
