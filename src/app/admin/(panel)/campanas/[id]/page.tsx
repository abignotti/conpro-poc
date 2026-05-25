import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { prisma } from "@/lib/db";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { closeCampaign } from "@/actions/admin";
import { formatCLP } from "@/lib/format";
import { CAMPAIGN_STATUS_LABEL, committedUnits, isExpired, progressPercent } from "@/lib/campaigns";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Detalle de campaña" };

export default async function CampaignDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const campaign = await prisma.campaign.findUnique({
    where: { id },
    include: { product: true, orders: { orderBy: { createdAt: "desc" } } },
  });
  if (!campaign) notFound();

  const committed = committedUnits(campaign.orders);
  const reached = committed >= campaign.product.minUnits;
  const isOpen = campaign.status === "OPEN" || campaign.status === "REACHED";
  const overdue = isExpired(campaign.closesAt) && isOpen;
  const fmtDate = (d: Date) =>
    d.toLocaleString("es-CL", { day: "2-digit", month: "long", year: "numeric", hour: "2-digit", minute: "2-digit" });

  return (
    <div className="space-y-6">
      <Link
        href="/admin/campanas"
        className="inline-flex items-center gap-1.5 text-sm text-muted-foreground transition-colors hover:text-foreground"
      >
        <ArrowLeft className="size-4" aria-hidden />
        Volver a campañas
      </Link>

      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">{campaign.product.name}</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {campaign.product.unit} · {formatCLP(campaign.product.wholesalePrice)} por unidad
          </p>
        </div>
        <div className="flex items-center gap-2">
          {overdue && <Badge variant="destructive">Vencida, requiere cierre</Badge>}
          <Badge variant={reached || campaign.status === "CLOSED_OK" ? "default" : "secondary"}>
            {CAMPAIGN_STATUS_LABEL[campaign.status]}
          </Badge>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="rounded-lg border p-4">
          <p className="text-sm text-muted-foreground">Avance del pedido grupal</p>
          <p className="mt-1 text-lg font-semibold">
            {committed} / {campaign.product.minUnits} unidades
          </p>
          <Progress className="mt-2" value={progressPercent(committed, campaign.product.minUnits)} />
        </div>
        <div className="rounded-lg border p-4 text-sm">
          <div className="flex justify-between py-1">
            <span className="text-muted-foreground">Abierta</span>
            <span>{fmtDate(campaign.openedAt)}</span>
          </div>
          <div className="flex justify-between py-1">
            <span className="text-muted-foreground">Cierra</span>
            <span>{fmtDate(campaign.closesAt)}</span>
          </div>
          {campaign.closedAt && (
            <div className="flex justify-between py-1">
              <span className="text-muted-foreground">Cerrada</span>
              <span>{fmtDate(campaign.closedAt)}</span>
            </div>
          )}
        </div>
      </div>

      {isOpen && (
        <div className="flex flex-wrap gap-3 rounded-lg border bg-muted/30 p-4">
          <form action={closeCampaign}>
            <input type="hidden" name="campaignId" value={campaign.id} />
            <input type="hidden" name="outcome" value="ok" />
            <Button type="submit">Cerrar campaña con éxito</Button>
          </form>
          <form action={closeCampaign}>
            <input type="hidden" name="campaignId" value={campaign.id} />
            <input type="hidden" name="outcome" value="fail" />
            <Button type="submit" variant="outline">
              Cerrar sin alcanzar mínimo
            </Button>
          </form>
          <p className="w-full text-xs text-muted-foreground">
            Cerrar sin mínimo cancela todas las órdenes de esta campaña.
          </p>
        </div>
      )}

      <section>
        <h2 className="mb-3 font-medium">Pedidos ({campaign.orders.length})</h2>
        <div className="rounded-lg border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Cliente</TableHead>
                <TableHead>Contacto</TableHead>
                <TableHead className="text-right">Unidades</TableHead>
                <TableHead>Entrega</TableHead>
                <TableHead className="text-right">Total</TableHead>
                <TableHead>Estado</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {campaign.orders.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={6} className="py-8 text-center text-muted-foreground">
                    Aún no hay pedidos en esta campaña.
                  </TableCell>
                </TableRow>
              ) : (
                campaign.orders.map((o) => (
                  <TableRow key={o.id}>
                    <TableCell className="font-medium">{o.customerName}</TableCell>
                    <TableCell className="text-sm text-muted-foreground">
                      <div>{o.customerEmail}</div>
                      <div>{o.customerPhone}</div>
                    </TableCell>
                    <TableCell className="text-right tabular-nums">{o.units}</TableCell>
                    <TableCell className="text-sm">
                      {o.deliveryMethod === "DELIVERY"
                        ? `Despacho · ${o.deliveryAddress ?? ""}`
                        : `Retiro · ${o.pickupPoint ?? ""}`}
                    </TableCell>
                    <TableCell className="text-right tabular-nums">{formatCLP(o.totalAmount)}</TableCell>
                    <TableCell>
                      <Badge variant={o.status === "CONFIRMED" ? "secondary" : "outline"}>
                        {o.status === "CONFIRMED" ? "Confirmado" : "Cancelado"}
                      </Badge>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </div>
      </section>
    </div>
  );
}
