import type { DeliveryMethod } from "@prisma/client";

// Fee por unidad según método de entrega (valores desde AdminConfig).
export function feePerUnit(
  method: DeliveryMethod,
  deliveryFeePerUnit: number,
  pickupFeePerUnit: number,
): number {
  return method === "DELIVERY" ? deliveryFeePerUnit : pickupFeePerUnit;
}

// Totales que ve el cliente. No incluye costo al proveedor ni margen de Conpro.
export function customerTotals(args: {
  units: number;
  wholesalePrice: number;
  feePerUnit: number;
}): { productSubtotal: number; shippingTotal: number; total: number } {
  const productSubtotal = args.units * args.wholesalePrice;
  const shippingTotal = args.units * args.feePerUnit;
  return { productSubtotal, shippingTotal, total: productSubtotal + shippingTotal };
}

// Comisión Conpro = margen (precio mayorista − costo proveedor) × unidades.
// Decisión del POC: la comisión es el margen (sección 6.2 del spec), no un % del GMV.
// Solo para uso interno del admin; nunca se muestra al cliente.
export function conproMargin(args: {
  units: number;
  wholesalePrice: number;
  supplierCost: number;
}): number {
  return args.units * (args.wholesalePrice - args.supplierCost);
}
