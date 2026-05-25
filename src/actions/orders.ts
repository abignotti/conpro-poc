"use server";

import { z } from "zod";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/db";
import { committedUnits } from "@/lib/campaigns";
import { conproMargin, customerTotals, feePerUnit } from "@/lib/pricing";

const schema = z
  .object({
    campaignId: z.string().min(1),
    customerName: z.string().trim().min(2, "Ingresa tu nombre completo"),
    customerEmail: z.email("Correo electrónico inválido"),
    customerPhone: z.string().trim().min(6, "Teléfono inválido"),
    units: z.coerce
      .number()
      .int("Cantidad inválida")
      .min(1, "Debes pedir al menos 1 unidad")
      .max(1000, "Cantidad demasiado alta"),
    deliveryMethod: z.enum(["DELIVERY", "PICKUP"]),
    deliveryAddress: z.string().trim().optional(),
    pickupPoint: z.string().trim().optional(),
  })
  .refine((d) => d.deliveryMethod !== "DELIVERY" || (d.deliveryAddress?.length ?? 0) > 3, {
    message: "Ingresa una dirección de entrega",
    path: ["deliveryAddress"],
  })
  .refine((d) => d.deliveryMethod !== "PICKUP" || (d.pickupPoint?.length ?? 0) > 1, {
    message: "Indica un punto de retiro",
    path: ["pickupPoint"],
  });

export type CreateOrderState = {
  ok: boolean;
  fieldErrors?: Record<string, string>;
  formError?: string;
};

export async function createOrder(
  _prev: CreateOrderState,
  formData: FormData,
): Promise<CreateOrderState> {
  const parsed = schema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const issue of parsed.error.issues) {
      const key = String(issue.path[0] ?? "form");
      if (!fieldErrors[key]) fieldErrors[key] = issue.message;
    }
    return { ok: false, fieldErrors };
  }
  const data = parsed.data;

  const campaign = await prisma.campaign.findUnique({
    where: { id: data.campaignId },
    include: { product: true, orders: true },
  });
  if (!campaign) return { ok: false, formError: "La campaña no existe." };
  if (campaign.status !== "OPEN" && campaign.status !== "REACHED") {
    return { ok: false, formError: "Este pedido grupal ya está cerrado." };
  }
  if (campaign.closesAt.getTime() < Date.now()) {
    return { ok: false, formError: "El plazo para sumarse a este pedido ya venció." };
  }

  const config = await prisma.adminConfig.findUnique({ where: { id: "singleton" } });
  const fee = feePerUnit(
    data.deliveryMethod,
    config?.deliveryFeePerUnit ?? 3380,
    config?.pickupFeePerUnit ?? 2590,
  );

  const { total } = customerTotals({
    units: data.units,
    wholesalePrice: campaign.product.wholesalePrice,
    feePerUnit: fee,
  });
  const conproFee = conproMargin({
    units: data.units,
    wholesalePrice: campaign.product.wholesalePrice,
    supplierCost: campaign.product.supplierCost,
  });

  const order = await prisma.order.create({
    data: {
      campaignId: campaign.id,
      customerName: data.customerName,
      customerEmail: data.customerEmail,
      customerPhone: data.customerPhone,
      units: data.units,
      deliveryMethod: data.deliveryMethod,
      deliveryAddress: data.deliveryMethod === "DELIVERY" ? data.deliveryAddress : null,
      pickupPoint: data.deliveryMethod === "PICKUP" ? data.pickupPoint : null,
      totalAmount: total,
      conproFee,
    },
  });

  // Transición OPEN -> REACHED si con esta orden se alcanza el mínimo.
  const committed = committedUnits([
    ...campaign.orders,
    { units: data.units, status: "CONFIRMED" },
  ]);
  if (campaign.status === "OPEN" && committed >= campaign.product.minUnits) {
    await prisma.campaign.update({
      where: { id: campaign.id },
      data: { status: "REACHED" },
    });
  }

  revalidatePath("/productos");
  revalidatePath(`/productos/${campaign.product.slug}`);
  redirect(`/orden/${order.id}`);
}
