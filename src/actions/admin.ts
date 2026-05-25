"use server";

import { z } from "zod";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/db";
import { ADMIN_COOKIE, sessionToken } from "@/lib/auth";

// ---------------------------------------------------------------- auth

export type LoginState = { error?: string };

export async function login(_prev: LoginState, formData: FormData): Promise<LoginState> {
  const password = String(formData.get("password") ?? "");
  const next = String(formData.get("next") ?? "/admin");
  const expected = process.env.ADMIN_PASSWORD;

  if (!expected) return { error: "ADMIN_PASSWORD no está configurada en el servidor." };
  if (password !== expected) return { error: "Contraseña incorrecta." };

  const store = await cookies();
  store.set(ADMIN_COOKIE, await sessionToken(expected), {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    secure: process.env.NODE_ENV === "production",
    maxAge: 60 * 60 * 8,
  });
  redirect(next.startsWith("/admin") ? next : "/admin");
}

export async function logout() {
  const store = await cookies();
  store.delete(ADMIN_COOKIE);
  redirect("/admin/login");
}

// ---------------------------------------------------------------- campañas

const campaignSchema = z.object({
  productId: z.string().min(1),
  closesAt: z.string().min(1),
});

export async function createCampaign(formData: FormData) {
  const parsed = campaignSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) redirect("/admin/campanas/nueva?error=1");

  const closesAt = new Date(parsed.data.closesAt);
  if (Number.isNaN(closesAt.getTime())) redirect("/admin/campanas/nueva?error=1");

  const campaign = await prisma.campaign.create({
    data: { productId: parsed.data.productId, closesAt },
  });

  revalidatePath("/admin/campanas");
  revalidatePath("/productos");
  redirect(`/admin/campanas/${campaign.id}`);
}

export async function closeCampaign(formData: FormData) {
  const id = String(formData.get("campaignId") ?? "");
  const outcome = String(formData.get("outcome") ?? "");
  if (!id) return;

  if (outcome === "ok") {
    await prisma.campaign.update({
      where: { id },
      data: { status: "CLOSED_OK", closedAt: new Date() },
    });
  } else if (outcome === "fail") {
    // Cierre sin mínimo: las órdenes asociadas pasan a CANCELLED.
    await prisma.$transaction([
      prisma.order.updateMany({ where: { campaignId: id }, data: { status: "CANCELLED" } }),
      prisma.campaign.update({
        where: { id },
        data: { status: "CLOSED_FAIL", closedAt: new Date() },
      }),
    ]);
  }

  revalidatePath(`/admin/campanas/${id}`);
  revalidatePath("/admin/campanas");
  revalidatePath("/admin");
  revalidatePath("/productos");
  redirect(`/admin/campanas/${id}`);
}

// ---------------------------------------------------------------- productos

export async function toggleProductActive(formData: FormData) {
  const id = String(formData.get("productId") ?? "");
  const active = String(formData.get("active") ?? "") === "true";
  if (!id) return;

  await prisma.product.update({ where: { id }, data: { active: !active } });
  revalidatePath("/admin/productos");
  revalidatePath("/productos");
}

const productSchema = z.object({
  name: z.string().trim().min(2),
  slug: z
    .string()
    .trim()
    .min(2)
    .regex(/^[a-z0-9-]+$/, "El slug solo admite minúsculas, números y guiones"),
  description: z.string().trim().min(2),
  unit: z.string().trim().min(1),
  imageUrl: z.string().trim().min(1),
  retailPrice: z.coerce.number().int().min(0),
  wholesalePrice: z.coerce.number().int().min(0),
  supplierCost: z.coerce.number().int().min(0),
  minUnits: z.coerce.number().int().min(1),
  supplierId: z.string().min(1),
});

export async function updateProduct(formData: FormData) {
  const id = String(formData.get("id") ?? "");
  const parsed = productSchema.safeParse(Object.fromEntries(formData));
  if (!id || !parsed.success) redirect(`/admin/productos/${id}?error=1`);

  const d = parsed.data;
  await prisma.product.update({
    where: { id },
    data: {
      name: d.name,
      slug: d.slug,
      description: d.description,
      unit: d.unit,
      imageUrl: d.imageUrl,
      retailPrice: d.retailPrice,
      wholesalePrice: d.wholesalePrice,
      supplierCost: d.supplierCost,
      minUnits: d.minUnits,
      supplierId: d.supplierId,
      active: formData.get("active") === "on",
    },
  });

  revalidatePath("/admin/productos");
  revalidatePath("/productos");
  revalidatePath(`/productos/${d.slug}`);
  redirect("/admin/productos?saved=1");
}

// ---------------------------------------------------------------- config

const configSchema = z.object({
  deliveryFeePerUnit: z.coerce.number().int().min(0),
  pickupFeePerUnit: z.coerce.number().int().min(0),
  conproFeePercent: z.coerce.number().min(0).max(1),
});

export async function updateConfig(formData: FormData) {
  const parsed = configSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) redirect("/admin/config?error=1");

  await prisma.adminConfig.update({
    where: { id: "singleton" },
    data: parsed.data,
  });

  revalidatePath("/admin/config");
  redirect("/admin/config?saved=1");
}
