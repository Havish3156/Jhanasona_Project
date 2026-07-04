// app/api/orders/route.ts
import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { isAdmin } from '@/lib/auth';

export async function GET(req: NextRequest) {
  if (!isAdmin(req)) return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
  return NextResponse.json({ success: true, data: await db.getOrders() });
}

export async function POST(req: NextRequest) {
  const body = await req.json();
  const { customerName, customerEmail, items, address } = body;
  if (!customerName || !customerEmail || !items?.length || !address) {
    return NextResponse.json({ success: false, error: 'Missing required fields' }, { status: 400 });
  }
  const total = items.reduce((sum: number, item: { price: number; quantity: number }) => sum + item.price * item.quantity, 0);
  const order = await db.createOrder({ userId: null, customerName, customerEmail, items, total, status: 'pending', address });
  return NextResponse.json({ success: true, data: order, message: 'Order placed successfully!' }, { status: 201 });
}
