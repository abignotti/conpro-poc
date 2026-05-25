import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { prisma } from "@/lib/db";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { CheckoutForm } from "@/components/CheckoutForm";
import { Countdown } from "@/components/Countdown";
import { committedUnits, isExpired, progressPercent } from "@/lib/campaigns";
import { formatCLP } from "@/lib/format";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Checkout" };

export default async function CheckoutPage({
  params,
}: {
  params: Promise<{ campaignId: string }>;
}) {
  const { campaignId } = await params;

  const campaign = await prisma.campaign.findUnique({
    where: { id: campaignId },
    include: { product: { include: { supplier: true } }, orders: true },
  });
  if (!campaign) notFound();

  const product = campaign.product;
  const isOpen = campaign.status === "OPEN" || campaign.status === "REACHED";
  const expired = isExpired(campaign.closesAt);
  const committed = committedUnits(campaign.orders);

  const config = await prisma.adminConfig.findUnique({ where: { id: "singleton" } });
  const deliveryFeePerUnit = config?.deliveryFeePerUnit ?? 3380;
  const pickupFeePerUnit = config?.pickupFeePerUnit ?? 2590;

  return (
    <div className="mx-auto max-w-4xl px-4 py-10">
      <Link
        href={`/productos/${product.slug}`}
        className="mb-6 inline-flex items-center gap-1.5 text-sm text-muted-foreground transition-colors hover:text-foreground"
      >
        <ArrowLeft className="size-4" aria-hidden />
        Volver al producto
      </Link>

      <div className="mb-8">
        <h1 className="text-2xl font-semibold tracking-tight">Súmate al pedido</h1>
        <p className="mt-1 text-muted-foreground">
          {product.name} · {product.unit} · {formatCLP(product.wholesalePrice)} por unidad
        </p>
      </div>

      {!isOpen || expired ? (
        <div className="rounded-lg border p-6">
          <p className="font-medium">Este pedido grupal ya no recibe órdenes.</p>
          <p className="mt-1 text-sm text-muted-foreground">
            {expired
              ? "El plazo para sumarse venció."
              : "La campaña fue cerrada por el administrador."}
          </p>
          <Button asChild variant="outline" className="mt-4">
            <Link href="/productos">Ver otros productos</Link>
          </Button>
        </div>
      ) : (
        <>
          <div className="mb-8 rounded-lg border p-4">
            <div className="flex items-center justify-between text-sm">
              <span className="text-muted-foreground">
                {committed} de {product.minUnits} unidades comprometidas
              </span>
              <span className="text-muted-foreground">
                Cierra en <Countdown closesAt={campaign.closesAt.toISOString()} />
              </span>
            </div>
            <Progress className="mt-2" value={progressPercent(committed, product.minUnits)} />
          </div>

          <CheckoutForm
            campaignId={campaign.id}
            productName={product.name}
            unit={product.unit}
            wholesalePrice={product.wholesalePrice}
            deliveryFeePerUnit={deliveryFeePerUnit}
            pickupFeePerUnit={pickupFeePerUnit}
          />
        </>
      )}
    </div>
  );
}
