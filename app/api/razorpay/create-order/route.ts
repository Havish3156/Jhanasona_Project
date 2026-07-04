// app/api/razorpay/create-order/route.ts
// Creates a Razorpay order and persists a pending order to the database.
// Called by the Android app BEFORE showing the Razorpay payment sheet.

import { NextRequest, NextResponse } from 'next/server';
import Razorpay from 'razorpay';
import { db } from '@/lib/db';

const razorpay = new Razorpay({
  key_id:     process.env.RAZORPAY_KEY_ID!,
  key_secret: process.env.RAZORPAY_KEY_SECRET!,
});

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { userId, customerName, customerEmail, items, address, currency = 'INR' } = body;

    // ── Validate input ───────────────────────────────────────────────────────
    if (!customerName || !items?.length || !address) {
      return NextResponse.json(
        { success: false, error: 'Missing required fields: customerName, items, address' },
        { status: 400 }
      );
    }

    // ── Calculate total from items (amount in paise = rupees × 100) ──────────
    const totalRupees: number = items.reduce(
      (sum: number, item: { price: number; quantity: number }) =>
        sum + item.price * item.quantity,
      0
    );
    const amountPaise = Math.round(totalRupees * 100);

    // ── Create order in Razorpay ─────────────────────────────────────────────
    const razorpayOrder = await razorpay.orders.create({
      amount:   amountPaise,
      currency: currency,
      receipt:  `rcpt_${Date.now()}`,
      notes: {
        userId:        userId ?? '',
        customerName:  customerName,
        customerEmail: customerEmail ?? '',
      },
    });

    // ── Persist pending order to our database ────────────────────────────────
    const dbOrder = await db.createOrder({
      userId:           userId || null,
      customerName:     customerName,
      customerEmail:    customerEmail ?? '',
      items:            items,
      total:            totalRupees,
      status:           'pending',
      address:          address,
      razorpayOrderId:  razorpayOrder.id,
      razorpayPaymentId: null,
      razorpaySignature: null,
      paymentStatus:    'unpaid',
    });

    // ── Return order details to Android app ──────────────────────────────────
    return NextResponse.json({
      success: true,
      data: {
        orderId:         dbOrder.id,          // our internal DB order id
        razorpayOrderId: razorpayOrder.id,    // Razorpay order id (order_xxx)
        amount:          amountPaise,          // in paise
        currency:        currency,
        keyId:           process.env.RAZORPAY_KEY_ID, // public key for SDK
        customerName:    customerName,
        customerEmail:   customerEmail ?? '',
      },
    }, { status: 201 });

  } catch (err: unknown) {
    console.error('[razorpay/create-order]', err);
    const message = err instanceof Error ? err.message : 'Internal server error';
    return NextResponse.json({ success: false, error: message }, { status: 500 });
  }
}
