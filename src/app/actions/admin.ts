"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";

import { createAdminSession, getAdminSession, revokeAdminSession, verifyAdminPassword } from "@/lib/admin/auth";
import { saveAdminProduct } from "@/lib/admin/products";
import { advanceDemoShipment } from "@/lib/store/orders";
import { updateSupportRequestStatus } from "@/lib/store/support";

export type AdminLoginState = { message: string };

export async function adminLoginAction(_state: AdminLoginState, formData: FormData): Promise<AdminLoginState> {
  const password = formData.get("password");
  if (typeof password !== "string" || !verifyAdminPassword(password)) {
    return { message: "Invalid password or admin configuration." };
  }
  await createAdminSession();
  redirect("/admin");
}

export async function adminLogoutAction() {
  await revokeAdminSession();
  redirect("/admin/login");
}

const productSchema = z.object({
  id: z.string().uuid().optional(),
  slug: z.string().trim().min(3).max(120).regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Use a lowercase URL slug."),
  categoryId: z.string().min(1),
  name: z.string().trim().min(3).max(160),
  brand: z.string().trim().min(2).max(100),
  description: z.string().trim().min(20).max(1000),
  price: z.coerce.number().positive().max(10_000_000),
  originalPrice: z.union([z.literal(""), z.coerce.number().positive().max(10_000_000)]),
  rating: z.coerce.number().min(0).max(5),
  reviewCount: z.coerce.number().int().min(0),
  imageUrl: z.url().startsWith("https://"),
  active: z.boolean(),
  sku: z.string().trim().min(3).max(80),
  stock: z.coerce.number().int().min(0).max(1_000_000),
});

export type AdminProductState = { message: string; errors?: Record<string, string[]> };

export async function saveProductAction(_state: AdminProductState, formData: FormData): Promise<AdminProductState> {
  if (!(await getAdminSession())) return { message: "Your admin session has expired." };
  const values = Object.fromEntries(formData);
  const result = productSchema.safeParse({ ...values, active: formData.get("active") === "on" });
  if (!result.success) return { message: "Check the highlighted fields.", errors: result.error.flatten().fieldErrors };

  let productId: string;
  try {
    productId = await saveAdminProduct({
      ...result.data,
      price: Math.round(result.data.price * 100),
      originalPrice: result.data.originalPrice === "" ? null : Math.round(result.data.originalPrice * 100),
      rating: Math.round(result.data.rating * 10),
    });
    revalidatePath("/");
    revalidatePath("/products");
    revalidatePath("/admin/products");
  } catch (error) {
    return { message: error instanceof Error ? error.message : "Could not save the product." };
  }
  redirect(`/admin/products/${productId}`);
}

export async function advanceDemoShipmentAction(formData: FormData) {
  if (!(await getAdminSession())) redirect("/admin/login");
  const parsed = z.object({
    shipmentId: z.string().uuid(),
    status: z.enum(["picked_up", "in_transit", "out_for_delivery", "delivered", "exception"]),
  }).safeParse(Object.fromEntries(formData));
  if (!parsed.success) redirect("/admin/orders?error=invalid-update");
  try {
    await advanceDemoShipment(parsed.data.shipmentId, parsed.data.status);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Could not update demo shipment.";
    redirect(`/admin/orders?error=${encodeURIComponent(message)}`);
  }
  revalidatePath("/admin/orders");
  revalidatePath("/account");
  redirect("/admin/orders?updated=1");
}

export async function reviewSupportRequestAction(formData: FormData) {
  if (!(await getAdminSession())) redirect("/admin/login");
  const parsed = z.object({
    requestId: z.string().uuid(),
    status: z.enum(["approved", "rejected", "completed"]),
  }).safeParse(Object.fromEntries(formData));
  if (!parsed.success) redirect("/admin/support?error=invalid-update");
  try {
    await updateSupportRequestStatus(parsed.data.requestId, parsed.data.status);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Could not update the support request.";
    redirect(`/admin/support?error=${encodeURIComponent(message)}`);
  }
  revalidatePath("/admin/support");
  revalidatePath("/account");
  redirect("/admin/support?updated=1");
}
