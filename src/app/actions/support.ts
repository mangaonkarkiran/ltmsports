"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { getCurrentUser } from "@/lib/auth/session";
import { cancelReorderReminder, createReorderReminder, createSupportRequest } from "@/lib/store/support";

export type SupportActionState = { message: string; success?: boolean };

export async function createSupportRequestAction(
  _state: SupportActionState,
  formData: FormData,
): Promise<SupportActionState> {
  const parsed = z.object({
    orderId: z.string().uuid(),
    requestType: z.enum(["return", "refund", "order_help"]),
    reason: z.string().trim().min(5).max(500),
    notes: z.string().trim().max(1000),
  }).safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { message: "Add a reason of at least five characters." };
  const user = await getCurrentUser();
  if (!user) return { message: "Sign in to contact support." };
  try {
    await createSupportRequest({ ...parsed.data, userId: user.id });
  } catch (error) {
    return { message: error instanceof Error ? error.message : "Could not create the support request." };
  }
  revalidatePath(`/account/orders/${parsed.data.orderId}`);
  return { message: "Support request submitted for review.", success: true };
}

export async function createReorderReminderAction(
  _state: SupportActionState,
  formData: FormData,
): Promise<SupportActionState> {
  const parsed = z.object({
    orderId: z.string().uuid(),
    orderItemId: z.string().uuid(),
    remindAt: z.string().min(1),
  }).safeParse(Object.fromEntries(formData));
  const remindAt = parsed.success ? new Date(parsed.data.remindAt) : null;
  if (!parsed.success || !remindAt || Number.isNaN(remindAt.getTime())) {
    return { message: "Choose a valid reminder date." };
  }
  const user = await getCurrentUser();
  if (!user) return { message: "Sign in to schedule a reminder." };
  try {
    await createReorderReminder({
      orderId: parsed.data.orderId,
      orderItemId: parsed.data.orderItemId,
      userId: user.id,
      remindAt,
    });
  } catch (error) {
    return { message: error instanceof Error ? error.message : "Could not schedule the reminder." };
  }
  revalidatePath("/account");
  return { message: "Reorder reminder saved.", success: true };
}

export async function cancelReorderReminderAction(reminderId: string): Promise<SupportActionState> {
  const parsed = z.string().uuid().safeParse(reminderId);
  if (!parsed.success) return { message: "Invalid reminder." };
  const user = await getCurrentUser();
  if (!user) return { message: "Sign in to manage reminders." };
  try {
    await cancelReorderReminder(parsed.data, user.id);
  } catch (error) {
    return { message: error instanceof Error ? error.message : "Could not cancel the reminder." };
  }
  revalidatePath("/account");
  return { message: "Reminder cancelled.", success: true };
}
