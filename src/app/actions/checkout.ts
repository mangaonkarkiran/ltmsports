"use server";

import { redirect } from "next/navigation";
import { z } from "zod";

import { getCurrentUser } from "@/lib/auth/session";
import { createRazorpayOrder, verifyRazorpayPayment, type RazorpayOrder } from "@/lib/payments/razorpay";
import { getCart } from "@/lib/store/cart";
import { createGuestOrder } from "@/lib/store/orders";
import { getCurrentAnonymousSession } from "@/lib/store/session";
import { ensureAddressSaved } from "@/lib/store/addresses";

const checkoutSchema = z.object({
  guestName: z.string().trim().min(2, "Enter your full name.").max(100),
  guestEmail: z.email("Enter a valid email address.").max(200),
  guestPhone: z.string().trim().regex(/^[+\d][\d\s-]{7,19}$/, "Enter a valid phone number."),
  addressLine1: z.string().trim().min(5, "Enter your street address.").max(200),
  addressLine2: z.string().trim().max(200),
  city: z.string().trim().min(2, "Enter your city.").max(100),
  state: z.string().trim().min(2, "Enter your state.").max(100),
  postalCode: z.string().trim().regex(/^\d{6}$/, "Enter a valid 6-digit PIN code."),
});

export type CheckoutDetails = z.infer<typeof checkoutSchema>;

export type CheckoutState = {
  message: string;
  errors?: Record<string, string[]>;
  stage?: "payment";
  checkout?: CheckoutDetails;
  razorpay?: RazorpayOrder;
};

export async function checkoutAction(_state: CheckoutState, formData: FormData): Promise<CheckoutState> {
  const result = checkoutSchema.safeParse(Object.fromEntries(formData));
  if (!result.success) {
    return { message: "Check the highlighted fields.", errors: result.error.flatten().fieldErrors };
  }

  const session = await getCurrentAnonymousSession();
  if (!session) return { message: "Your cart session has expired." };

  const user = await getCurrentUser();
  if (!user) redirect("/login?redirect=/checkout");

  const cart = await getCart(session.id);
  if (!cart?.items.length) return { message: "Your cart is empty." };

  let razorpay: RazorpayOrder;
  try {
    razorpay = await createRazorpayOrder({ amount: cart.total, sessionId: session.id });
  } catch (error) {
    return { message: error instanceof Error ? error.message : "Razorpay is unavailable." };
  }
  return { message: "", stage: "payment", checkout: result.data, razorpay };
}

const paymentCompletionSchema = z.object({
  orderId: z.string().min(8).max(64),
  paymentId: z.string().min(8).max(64),
  signature: z.string().regex(/^[a-f\d]{64}$/i),
  amount: z.number().int().positive(),
  expiresAt: z.number().int().positive(),
  sessionToken: z.string().regex(/^[a-f\d]{64}$/i),
  checkout: checkoutSchema,
});

export async function completeRazorpayCheckout(input: unknown): Promise<never> {
  const parsed = paymentCompletionSchema.safeParse(input);
  if (!parsed.success) throw new Error("Payment details were incomplete. Please review checkout and try again.");
  const session = await getCurrentAnonymousSession();
  if (!session) throw new Error("Your cart session has expired.");
  const user = await getCurrentUser();
  if (!user) redirect("/login?redirect=/checkout");

  const cart = await getCart(session.id);
  if (!cart?.items.length) throw new Error("Your cart is empty.");
  if (cart.total !== parsed.data.amount) throw new Error("Your cart total changed. Review checkout again.");

  const payment = await verifyRazorpayPayment({
    orderId: parsed.data.orderId,
    paymentId: parsed.data.paymentId,
    signature: parsed.data.signature,
    amount: parsed.data.amount,
    sessionId: session.id,
    expiresAt: parsed.data.expiresAt,
    sessionToken: parsed.data.sessionToken,
  });
  const { publicToken } = await createGuestOrder(session.id, parsed.data.checkout, user.id, payment);
  await ensureAddressSaved(user.id, {
    fullName: parsed.data.checkout.guestName,
    phone: parsed.data.checkout.guestPhone,
    addressLine1: parsed.data.checkout.addressLine1,
    addressLine2: parsed.data.checkout.addressLine2,
    city: parsed.data.checkout.city,
    state: parsed.data.checkout.state,
    postalCode: parsed.data.checkout.postalCode,
  });
  redirect(`/orders/${publicToken}`);
}
