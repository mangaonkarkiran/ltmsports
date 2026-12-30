import "server-only";

import { createHash, randomBytes, randomUUID } from "node:crypto";
import { and, desc, eq, sql } from "drizzle-orm";

import { db } from "@/lib/db";
import { cartItems, carts, coupons, orderItems, orders, products, productVariants, shipmentEvents, shipments } from "@/lib/db/schema";
import type { PaymentDetails } from "@/lib/payments/razorpay";
import { canTransitionShipment, getNextShipmentStatuses, orderStatusForShipment, type ShipmentStatus } from "./workflow";

import { computeDiscount, isCouponRedeemable } from "./coupons";

export interface GuestDetails {
  guestName: string;
  guestEmail: string;
  guestPhone: string;
  addressLine1: string;
  addressLine2: string;
  city: string;
  state: string;
  postalCode: string;
}

const hashToken = (token: string) => createHash("sha256").update(token).digest("hex");

export async function createGuestOrder(sessionId: string, guest: GuestDetails, userId: string, payment: PaymentDetails) {
  return db.transaction(async (tx) => {
    const [existingPayment] = await tx.select({ id: orders.id })
      .from(orders)
      .where(eq(orders.razorpayPaymentId, payment.paymentId))
      .limit(1)
      .all();
    if (existingPayment) throw new Error("This Razorpay payment was already used for an order.");

    const [cart] = await tx
      .select()
      .from(carts)
      .where(and(eq(carts.sessionId, sessionId), eq(carts.status, "active")))
      .limit(1)
      .all();
    if (!cart) throw new Error("Your cart is empty or has expired.");

    const items = await tx
      .select({
        productId: products.id,
        variantId: productVariants.id,
        productName: products.name,
        brand: products.brand,
        imageUrl: products.imageUrl,
        price: products.price,
        active: products.active,
        variantActive: productVariants.active,
        sku: productVariants.sku,
        size: productVariants.size,
        color: productVariants.color,
        stock: productVariants.stock,
        quantity: cartItems.quantity,
      })
      .from(cartItems)
      .innerJoin(productVariants, eq(cartItems.productVariantId, productVariants.id))
      .innerJoin(products, eq(productVariants.productId, products.id))
      .where(eq(cartItems.cartId, cart.id))
      .all();

    if (!items.length) throw new Error("Your cart is empty.");
    for (const item of items) {
      if (!item.active || !item.variantActive) throw new Error(`${item.productName} is no longer available.`);
      if (item.stock < item.quantity) throw new Error(`Only ${item.stock} units of ${item.productName} remain.`);
    }

    const subtotal = items.reduce((total, item) => total + item.price * item.quantity, 0);

    let couponCode: string | null = null;
    let discount = 0;
    if (cart.couponId) {
      const [coupon] = await tx.select().from(coupons).where(eq(coupons.id, cart.couponId)).limit(1).all();
      if (coupon && isCouponRedeemable(coupon, subtotal)) {
        couponCode = coupon.code;
        discount = computeDiscount(coupon, subtotal);
        await tx.update(coupons)
          .set({ redemptionCount: sql`${coupons.redemptionCount} + 1`, updatedAt: new Date() })
          .where(eq(coupons.id, coupon.id))
          .run();
      }
    }
    if (subtotal - discount !== payment.amount) {
      throw new Error("Your cart total changed. Review checkout and try again.");
    }

    const publicToken = randomBytes(32).toString("base64url");
    const orderId = randomUUID();
    const now = new Date();
    const orderNumber = `SN-${now.toISOString().slice(0, 10).replaceAll("-", "")}-${randomBytes(3).toString("hex").toUpperCase()}`;

    await tx.insert(orders)
      .values({
        id: orderId,
        publicTokenHash: hashToken(publicToken),
        sessionId,
        userId,
        orderNumber,
        status: "confirmed",
        ...guest,
        subtotal,
        delivery: 0,
        couponCode,
        discount,
        total: subtotal - discount,
        paymentProvider: payment.provider,
        paymentStatus: "paid",
        paymentReference: payment.paymentId,
        razorpayOrderId: payment.orderId,
        razorpayPaymentId: payment.paymentId,
        razorpaySignature: payment.signature,
        createdAt: now,
        updatedAt: now,
      })
      .run();


    await tx.insert(orderItems)
      .values(
        items.map((item) => ({
          id: randomUUID(),
          orderId,
          productId: item.productId,
          productVariantId: item.variantId,
          productName: item.productName,
          brand: item.brand,
          sku: item.sku,
          size: item.size,
          color: item.color,
          imageUrl: item.imageUrl,
          quantity: item.quantity,
          unitPrice: item.price,
          lineTotal: item.price * item.quantity,
        })),
      )
      .run();

    const shipmentId = randomUUID();
    const trackingNumber = `DEMO-${orderNumber}`;
    await tx.insert(shipments).values({
      id: shipmentId,
      orderId,
      carrier: "demo",
      trackingNumber,
      status: "label_created",
      createdAt: now,
      updatedAt: now,
    }).run();
    await tx.insert(shipmentEvents).values({
      id: randomUUID(),
      shipmentId,
      status: "label_created",
      description: "Demo shipment created. No external carrier has received this order.",
      source: "demo",
      occurredAt: now,
      createdAt: now,
    }).run();

    for (const item of items) {
      await tx.update(productVariants)
        .set({ stock: sql`${productVariants.stock} - ${item.quantity}`, updatedAt: now })
        .where(and(eq(productVariants.id, item.variantId), sql`${productVariants.stock} >= ${item.quantity}`))
        .run();
    }

    await tx.update(carts).set({ status: "completed", updatedAt: now }).where(eq(carts.id, cart.id)).run();
    return { publicToken, orderNumber };
  });
}

export async function getOrderByPublicToken(publicToken: string) {
  const [order] = await db
    .select()
    .from(orders)
    .where(eq(orders.publicTokenHash, hashToken(publicToken)))
    .limit(1)
    .all();
  if (!order) return null;

  const items = await db
    .select()
    .from(orderItems)
    .where(eq(orderItems.orderId, order.id))
    .all();
  return { ...order, items };
}

export async function getOrdersByUserId(userId: string) {
  return db.select().from(orders).where(eq(orders.userId, userId)).orderBy(desc(orders.createdAt)).all();
}

export async function getOrderForUser(orderId: string, userId: string) {
  const [order] = await db
    .select()
    .from(orders)
    .where(and(eq(orders.id, orderId), eq(orders.userId, userId)))
    .limit(1)
    .all();
  if (!order) return null;

  const items = await db.select().from(orderItems).where(eq(orderItems.orderId, order.id)).all();
  return { ...order, items };
}

export async function getOrderStatusForUser(orderNumber: string, userId: string) {
  const [order] = await db
    .select({
      id: orders.id,
      orderNumber: orders.orderNumber,
      status: orders.status,
      paymentStatus: orders.paymentStatus,
      createdAt: orders.createdAt,
      total: orders.total,
    })
    .from(orders)
    .where(and(eq(orders.orderNumber, orderNumber), eq(orders.userId, userId)))
    .limit(1)
    .all();
  if (!order) return null;

  const [shipment] = await db
    .select({
      carrier: shipments.carrier,
      trackingNumber: shipments.trackingNumber,
      status: shipments.status,
    })
    .from(shipments)
    .where(eq(shipments.orderId, order.id))
    .limit(1)
    .all();
  const events = shipment
    ? await db.select({
        status: shipmentEvents.status,
        description: shipmentEvents.description,
        occurredAt: shipmentEvents.occurredAt,
        source: shipmentEvents.source,
      }).from(shipmentEvents)
      .innerJoin(shipments, eq(shipmentEvents.shipmentId, shipments.id))
      .where(eq(shipments.orderId, order.id))
      .orderBy(desc(shipmentEvents.occurredAt))
      .all()
    : [];
  const items = await db
    .select({ productName: orderItems.productName, quantity: orderItems.quantity })
    .from(orderItems)
    .where(eq(orderItems.orderId, order.id))
    .all();
  return { ...order, items, shipment: shipment ?? null, shipmentEvents: events };
}

export async function getOrderShipmentsByUserId(userId: string) {
  const rows = await db
    .select({
      orderId: orders.id,
      orderNumber: orders.orderNumber,
      orderStatus: orders.status,
      createdAt: orders.createdAt,
      shipmentId: shipments.id,
      carrier: shipments.carrier,
      trackingNumber: shipments.trackingNumber,
      shipmentStatus: shipments.status,
    })
    .from(orders)
    .leftJoin(shipments, eq(shipments.orderId, orders.id))
    .where(eq(orders.userId, userId))
    .orderBy(desc(orders.createdAt))
    .all();
  return Promise.all(rows.map(async (row) => ({
    ...row,
    events: row.shipmentId
      ? await db.select({
          status: shipmentEvents.status,
          description: shipmentEvents.description,
          occurredAt: shipmentEvents.occurredAt,
          source: shipmentEvents.source,
        }).from(shipmentEvents)
        .where(eq(shipmentEvents.shipmentId, row.shipmentId))
        .orderBy(desc(shipmentEvents.occurredAt))
        .all()
      : [],
  })));
}

export async function getShipmentTimeline(orderId: string) {
  const [shipment] = await db.select({
    carrier: shipments.carrier,
    trackingNumber: shipments.trackingNumber,
    status: shipments.status,
  }).from(shipments).where(eq(shipments.orderId, orderId)).limit(1).all();
  if (!shipment) return null;
  const events = await db.select({
    status: shipmentEvents.status,
    description: shipmentEvents.description,
    occurredAt: shipmentEvents.occurredAt,
    source: shipmentEvents.source,
  }).from(shipmentEvents)
    .innerJoin(shipments, eq(shipmentEvents.shipmentId, shipments.id))
    .where(eq(shipments.orderId, orderId))
    .orderBy(desc(shipmentEvents.occurredAt))
    .all();
  return { ...shipment, events };
}

export async function getAdminOrdersWithShipments() {
  return db
    .select({
      id: orders.id,
      orderNumber: orders.orderNumber,
      status: orders.status,
      paymentStatus: orders.paymentStatus,
      total: orders.total,
      createdAt: orders.createdAt,
      shipmentId: shipments.id,
      carrier: shipments.carrier,
      trackingNumber: shipments.trackingNumber,
      shipmentStatus: shipments.status,
    })
    .from(orders)
    .leftJoin(shipments, eq(shipments.orderId, orders.id))
    .orderBy(desc(orders.createdAt))
    .limit(100)
    .all();
}

export function getNextDemoShipmentStatuses(currentStatus: ShipmentStatus) {
  return getNextShipmentStatuses(currentStatus);
}

export async function advanceDemoShipment(shipmentId: string, nextStatus: ShipmentStatus) {
  return db.transaction(async (tx) => {
    const [shipment] = await tx.select().from(shipments).where(eq(shipments.id, shipmentId)).limit(1).all();
    if (!shipment) throw new Error("Shipment not found.");
    if (shipment.carrier !== "demo") throw new Error("Only demo shipments can be advanced manually.");
    if (!canTransitionShipment(shipment.status, nextStatus)) {
      throw new Error(`Shipment cannot move from ${shipment.status} to ${nextStatus}.`);
    }

    const now = new Date();
    await tx.update(shipments).set({ status: nextStatus, updatedAt: now }).where(eq(shipments.id, shipmentId)).run();
    await tx.insert(shipmentEvents).values({
      id: randomUUID(),
      shipmentId,
      status: nextStatus,
      description: `Demo shipment status updated to ${nextStatus.replaceAll("_", " ")} by store admin.`,
      source: "admin",
      occurredAt: now,
      createdAt: now,
    }).run();
    const orderStatus = orderStatusForShipment(nextStatus);
    if (orderStatus) {
      await tx.update(orders).set({ status: orderStatus, updatedAt: now }).where(eq(orders.id, shipment.orderId)).run();
    }
  });
}
