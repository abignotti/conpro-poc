import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CheckCircle2 } from "lucide-react";
import { prisma } from "@/lib/db";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { committedUnits } from "@/lib/campaigns";
import { formatCLP } from "@/lib/format";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Pedido registrado" };

export default async function OrderConfirmationPage({
  params,
}: {
  params: Promise<{ orderId: string }>;
}) {
  const { orderId } = await params;

  const order = await prisma.order.findUnique({
    where: { id: orderId },
    include: { campaign: { include: { product: true, orders: true } } },
  });
  if (!order) notFound();

  const { campaign } = order;
  const product = campaign.product;
  const committed = committedUnits(campaign.orders);
  const reached = committed >= product.minUnits;

  return (
    <div className="mx-auto max-w-2xl px-4 py-12">
      <div className="flex items-center gap-3">
        <CheckCircle2 className="size-7" aria-hidden />
        <h1 className="text-2xl font-semibold tracking-tight">Tu pedido fue registrado</h1>
      </div>
      <p className="mt-2 text-muted-foreground">
        Guardamos tu reserva para <strong className="text-foreground">{product.name}</strong>.
        Recuerda que esto es una simulación: no se cobró dinero.
      </p>

      <div className="mt-6 rounded-lg border p-5">
        <h2 className="font-medium">Detalle del pedido</h2>
        <Separator className="my-4" />
        <dl className="space-y-2 text-sm">
          <div className="flex justify-between">
            <dt className="text-muted-foreground">Producto</dt>
            <dd className="text-right">
              {product.name} · {product.unit}
            </dd>
          </div>
          <div className="flex justify-between">
            <dt className="text-muted-foreground">Unidades</dt>
            <dd>{order.units}</dd>
          </div>
          <div className="flex justify-between">
            <dt className="text-muted-foreground">Entrega</dt>
            <dd className="text-right">
              {order.deliveryMethod === "DELIVERY"
                ? `Despacho · ${order.deliveryAddress}`
                : `Retiro · ${order.pickupPoint}`}
            </dd>
          </div>
          <div className="flex justify-between font-medium">
            <dt>Total simulado</dt>
            <dd>{formatCLP(order.totalAmount)}</dd>
          </div>
        </dl>
      </div>

      <div className="mt-6 rounded-lg border bg-muted/30 p-5">
        <h2 className="font-medium">¿Qué pasa ahora?</h2>
        <div className="mt-2 space-y-2 text-sm text-muted-foreground">
          <p>
            El pedido grupal lleva <strong className="text-foreground">{committed}</strong> de{" "}
            <strong className="text-foreground">{product.minUnits}</strong> unidades comprometidas.
          </p>
          {reached ? (
            <p>
              Ya se alcanzó el mínimo. Cuando cierre la campaña, Conpro coordina la compra
              con el proveedor y la entrega de tu pedido.
            </p>
          ) : (
            <p>
              Si al cierre se alcanza el mínimo, Conpro coordina la compra y la entrega. Si
              no se alcanza, el pedido se cancela y no se cobra nada (en una versión real, se
              haría la devolución correspondiente).
            </p>
          )}
        </div>
      </div>

      <Button asChild variant="outline" className="mt-6">
        <Link href="/productos">Ver más productos</Link>
      </Button>
    </div>
  );
}
