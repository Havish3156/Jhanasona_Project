// app/api/razorpay/verify-payment/route.ts
// Verifies the Razorpay payment signature, saves payment details to the
// database, updates the order status to 'confirmed', and returns the result
// to the Android app.

import { NextRequest, NextResponse } from 'next/server';
import crypto from 'crypto';
import { db } from '@/lib/db';

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const {
      orderId,            // our internal DB order id
      razorpayOrderId,    // order_xxx from Razorpay
      razorpayPaymentId,  // pay_xxx from Razorpay
      razorpaySignature,  // HMAC signature from Razorpay
    } = body;

    // ── Validate required fields ─────────────────────────────────────────────
    if (!orderId || !razorpayOrderId || !razorpayPaymentId || !razorpaySignature) {
      return NextResponse.json(
        {
          success: false,
          error:
            'Missing required fields: orderId, razorpayOrderId, razorpayPaymentId, razorpaySignature',
        },
        { status: 400 }
      );
    }

    // ── Verify HMAC-SHA256 signature ─────────────────────────────────────────
    // Razorpay signs: razorpay_order_id + "|" + razorpay_payment_id
    const expectedSignature = crypto
      .createHmac('sha256', process.env.RAZORPAY_KEY_SECRET!)
      .update(`${razorpayOrderId}|${razorpayPaymentId}`)
      .digest('hex');

    // Use string comparison first to avoid timingSafeEqual length mismatch error
    let isValid = false;
    try {
      if (expectedSignature.length === razorpaySignature.length) {
        isValid = crypto.timingSafeEqual(
          Buffer.from(expectedSignature, 'hex'),
          Buffer.from(razorpaySignature, 'hex')
        );
      }
    } catch (e) {
      isValid = false;
    }

    if (!isValid) {
      // Payment tampered / invalid — mark as failed
      await db.savePaymentDetails(orderId, razorpayPaymentId, razorpaySignature, 'failed');

      return NextResponse.json(
        { success: false, error: 'Payment signature verification failed' },
        { status: 400 }
      );
    }

    // ── Signature valid — save payment details & update order status ─────────
    const updatedOrder = await db.savePaymentDetails(
      orderId,
      razorpayPaymentId,
      razorpaySignature,
      'paid'
    );

    if (!updatedOrder) {
      return NextResponse.json(
        { success: false, error: 'Order not found' },
        { status: 404 }
      );
    }

    // ── Persist a payment record in the payments audit table ─────────────────
    await db.savePaymentRecord({
      orderId:           orderId,
      razorpayOrderId:   razorpayOrderId,
      razorpayPaymentId: razorpayPaymentId,
      razorpaySignature: razorpaySignature,
      amount:            updatedOrder.total,
      currency:          'INR',
      status:            'captured',
    });

    // ── Return success to Android app ────────────────────────────────────────
    return NextResponse.json({
      success: true,
      message: 'Payment verified and order confirmed',
      data: {
        orderId:           updatedOrder.id,
        razorpayOrderId:   updatedOrder.razorpayOrderId,
        razorpayPaymentId: updatedOrder.razorpayPaymentId,
        status:            updatedOrder.status,          // 'confirmed'
        paymentStatus:     updatedOrder.paymentStatus,   // 'paid'
        total:             updatedOrder.total,
        customerName:      updatedOrder.customerName,
        customerEmail:     updatedOrder.customerEmail,
        createdAt:         updatedOrder.createdAt,
      },
    });

  } catch (err: unknown) {
    console.error('[razorpay/verify-payment]', err);
    const message = err instanceof Error ? err.message : 'Internal server error';
    return NextResponse.json({ success: false, error: message }, { status: 500 });
  }
}
