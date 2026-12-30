import "server-only";

import { randomUUID } from "node:crypto";
import { and, desc, eq } from "drizzle-orm";

import { db } from "@/lib/db";
import { orderItems, orders, reorderReminders, supportRequests } from "@/lib/db/schema";

export type SupportRequestStatus = "pending_review" | "approved" | "rejected" | "completed";

export async function createSupportRequest(input: {
  orderId: string;
  userId: string;
  requestType: "return" | "refund" | "order_help";
  reason: string;
  notes?: string;
}) {
  const [ownedOrder] = await db.select({ id: orders.id }).from(orders)
    .where(and(eq(orders.id, input.orderId), eq(orders.userId, input.userId)))
    .limit(1).all();
  if (!ownedOrder) throw new Error("Order not found in your account.");

  const now = new Date();
  const id = randomUUID();
  await db.insert(supportRequests).values({
    id,
    orderId: input.orderId,
    userId: input.userId,
    requestType: input.requestType,
    reason: input.reason,
    notes: input.notes ?? "",
    createdAt: now,
    updatedAt: now,
  }).run();
  return id;
}

export async function getSupportRequestsForOrder(orderId: string, userId: string) {
  return db.select().from(supportRequests)
    .where(and(eq(supportRequests.orderId, orderId), eq(supportRequests.userId, userId)))
    .orderBy(desc(supportRequests.createdAt)).all();
}

export async function getAllSupportRequests() {
  return db.select({
    id: supportRequests.id,
    orderId: supportRequests.orderId,
    orderNumber: orders.orderNumber,
    userId: supportRequests.userId,
    requestType: supportRequests.requestType,
    status: supportRequests.status,
    reason: supportRequests.reason,
    notes: supportRequests.notes,
    createdAt: supportRequests.createdAt,
  }).from(supportRequests)
    .innerJoin(orders, eq(supportRequests.orderId, orders.id))
    .orderBy(desc(supportRequests.createdAt)).all();
}

export async function updateSupportRequestStatus(requestId: string, status: SupportRequestStatus) {
  const result = await db.update(supportRequests)
    .set({ status, updatedAt: new Date() })
    .where(eq(supportRequests.id, requestId)).run();
  if (!result.rowsAffected) throw new Error("Support request not found.");
}

export async function createReorderReminder(input: {
  orderId: string;
  orderItemId: string;
  userId: string;
  remindAt: Date;
}) {
  if (input.remindAt.getTime() <= Date.now()) throw new Error("Choose a reminder date in the future.");
  const [item] = await db.select({ id: orderItems.id }).from(orderItems)
    .innerJoin(orders, eq(orderItems.orderId, orders.id))
    .where(and(eq(orderItems.id, input.orderItemId), eq(orders.id, input.orderId), eq(orders.userId, input.userId)))
    .limit(1).all();
  if (!item) throw new Error("Order item not found in your account.");
  const now = new Date();
  const id = randomUUID();
  await db.insert(reorderReminders).values({
    id,
    orderId: input.orderId,
    orderItemId: input.orderItemId,
    userId: input.userId,
    remindAt: input.remindAt,
    createdAt: now,
    updatedAt: now,
  }).run();
  return id;
}

export async function getReorderRemindersForUser(userId: string) {
  return db.select({
    id: reorderReminders.id,
    orderNumber: orders.orderNumber,
    productName: orderItems.productName,
    remindAt: reorderReminders.remindAt,
    status: reorderReminders.status,
  }).from(reorderReminders)
    .innerJoin(orders, eq(reorderReminders.orderId, orders.id))
    .innerJoin(orderItems, eq(reorderReminders.orderItemId, orderItems.id))
    .where(eq(reorderReminders.userId, userId))
    .orderBy(desc(reorderReminders.remindAt)).all();
}

export async function cancelReorderReminder(reminderId: string, userId: string) {
  const result = await db.update(reorderReminders)
    .set({ status: "cancelled", updatedAt: new Date() })
    .where(and(eq(reorderReminders.id, reminderId), eq(reorderReminders.userId, userId), eq(reorderReminders.status, "scheduled")))
    .run();
  if (!result.rowsAffected) throw new Error("Active reminder not found.");
}
