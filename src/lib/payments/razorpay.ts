import "server-only";

import { createHmac, randomUUID, timingSafeEqual } from "node:crypto";

const API_BASE_URL = "https://api.razorpay.com/v1";
const PAYMENT_INTENT_TTL_MS = 15 * 60 * 1000;

export interface RazorpayOrder {
  id: string;
  amount: number;
  currency: "INR";
  keyId: string;
  expiresAt: number;
  sessionToken: string;
}

export interface PaymentDetails {
  provider: "razorpay";
  orderId: string;
  paymentId: string;
  signature: string;
  amount: number;
}

interface RazorpayPayment {
  id: string;
  order_id: string;
  amount: number;
  currency: string;
  status: string;
}

function credentials() {
  const keyId = process.env.RAZORPAY_KEY_ID;
  const keySecret = process.env.RAZORPAY_KEY_SECRET;
  if (!keyId || !keySecret) {
    throw new Error("Razorpay Test Mode is not configured. Set RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET.");
  }
  if (!keyId.startsWith("rzp_test_")) {
    throw new Error("Only Razorpay Test Mode keys are enabled. Live payments are not enabled.");
  }
  return { keyId, keySecret };
}

function sign(value: string) {
  const { keySecret } = credentials();
  return createHmac("sha256", keySecret).update(value).digest("hex");
}

function safeEqualHex(expected: string, actual: string) {
  if (!/^[a-f\d]{64}$/i.test(actual)) return false;
  const expectedBytes = Buffer.from(expected, "hex");
  const actualBytes = Buffer.from(actual, "hex");
  return expectedBytes.length === actualBytes.length && timingSafeEqual(expectedBytes, actualBytes);
}

async function razorpayRequest<T>(path: string, init: RequestInit = {}): Promise<T> {
  const { keyId, keySecret } = credentials();
  let response: Response;
  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      ...init,
      headers: {
        Authorization: `Basic ${Buffer.from(`${keyId}:${keySecret}`).toString("base64")}`,
        "Content-Type": "application/json",
        ...init.headers,
      },
      cache: "no-store",
      signal: AbortSignal.timeout(10_000),
    });
  } catch {
    throw new Error("Razorpay is unavailable right now. Please try again.");
  }
  if (!response.ok) throw new Error("Razorpay could not complete the request. Please try again.");
  try {
    return await response.json() as T;
  } catch {
    throw new Error("Razorpay returned an invalid response.");
  }
}

export async function createRazorpayOrder(input: {
  amount: number;
  sessionId: string;
}): Promise<RazorpayOrder> {
  if (!Number.isSafeInteger(input.amount) || input.amount < 100) {
    throw new Error("The checkout amount must be at least ₹1.");
  }
  const { keyId } = credentials();
  const order = await razorpayRequest<{ id: string; amount: number; currency: string }>("/orders", {
    method: "POST",
    body: JSON.stringify({
      amount: input.amount,
      currency: "INR",
      receipt: `ltm-${randomUUID()}`,
      partial_payment: false,
    }),
  });
  if (!order.id || order.amount !== input.amount || order.currency !== "INR") {
    throw new Error("Razorpay returned an order that does not match the checkout.");
  }
  const expiresAt = Date.now() + PAYMENT_INTENT_TTL_MS;
  return {
    id: order.id,
    amount: order.amount,
    currency: "INR",
    keyId,
    expiresAt,
    sessionToken: sign(`${order.id}|${order.amount}|${input.sessionId}|${expiresAt}`),
  };
}

export async function verifyRazorpayPayment(input: {
  orderId: string;
  paymentId: string;
  signature: string;
  amount: number;
  sessionId: string;
  expiresAt: number;
  sessionToken: string;
}): Promise<PaymentDetails> {
  if (!input.orderId.startsWith("order_") || !input.paymentId.startsWith("pay_")) {
    throw new Error("Razorpay returned invalid payment details.");
  }
  if (!Number.isSafeInteger(input.amount) || input.expiresAt <= Date.now()) {
    throw new Error("The payment session expired. Please review checkout again.");
  }
  const expectedSessionToken = sign(`${input.orderId}|${input.amount}|${input.sessionId}|${input.expiresAt}`);
  if (!safeEqualHex(expectedSessionToken, input.sessionToken)) {
    throw new Error("The payment session is invalid. Please review checkout again.");
  }
  const expectedSignature = sign(`${input.orderId}|${input.paymentId}`);
  if (!safeEqualHex(expectedSignature, input.signature)) {
    throw new Error("Razorpay payment signature verification failed.");
  }

  const payment = await razorpayRequest<RazorpayPayment>(`/payments/${encodeURIComponent(input.paymentId)}`);
  if (
    payment.id !== input.paymentId ||
    payment.order_id !== input.orderId ||
    payment.amount !== input.amount ||
    payment.currency !== "INR" ||
    payment.status !== "captured"
  ) {
    throw new Error("Razorpay has not confirmed a captured payment for this checkout.");
  }
  return {
    provider: "razorpay",
    orderId: input.orderId,
    paymentId: input.paymentId,
    signature: input.signature,
    amount: payment.amount,
  };
}

export function verifyRazorpayWebhook(rawBody: string, signature: string): boolean {
  const webhookSecret = process.env.RAZORPAY_WEBHOOK_SECRET;
  if (!webhookSecret) throw new Error("Razorpay webhook verification is not configured.");
  const expected = createHmac("sha256", webhookSecret).update(rawBody).digest("hex");
  return safeEqualHex(expected, signature);
}
