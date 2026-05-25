import type { Campaign, CampaignStatus, Order } from "@prisma/client";

export type CampaignWithOrders = Campaign & { orders: Order[] };

// Unidades comprometidas = suma de unidades de órdenes CONFIRMED. Se calcula al vuelo.
export function committedUnits(orders: Pick<Order, "units" | "status">[]): number {
  return orders
    .filter((o) => o.status === "CONFIRMED")
    .reduce((acc, o) => acc + o.units, 0);
}

// Avance 0–100 (cap a 100) de unidades comprometidas vs. mínimo.
export function progressPercent(committed: number, minUnits: number): number {
  if (minUnits <= 0) return 100;
  return Math.min(100, Math.round((committed / minUnits) * 100));
}

export function isExpired(closesAt: Date): boolean {
  return closesAt.getTime() < Date.now();
}

// Campaña "vigente" de un producto: la más reciente que está OPEN o REACHED.
export function getActiveCampaign<T extends { status: CampaignStatus; openedAt: Date }>(
  campaigns: T[],
): T | undefined {
  return campaigns
    .filter((c) => c.status === "OPEN" || c.status === "REACHED")
    .sort((a, b) => b.openedAt.getTime() - a.openedAt.getTime())[0];
}

export const CAMPAIGN_STATUS_LABEL: Record<CampaignStatus, string> = {
  OPEN: "Abierta",
  REACHED: "Mínimo alcanzado",
  CLOSED_OK: "Cerrada con éxito",
  CLOSED_FAIL: "Cerrada sin mínimo",
};
