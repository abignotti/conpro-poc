import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { prisma } from "@/lib/db";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { Countdown } from "@/components/Countdown";
import { formatCLP, savingsPercent } from "@/lib/format";
import { committedUnits, getActiveCampaign, isExpired, progressPercent } from "@/lib/campaigns";

export const dynamic = "force-dynamic";

async function getProduct(slug: string) {
  return prisma.product.findUnique({
    where: { slug },
    include: { supplier: true, campaigns: { include: { orders: true } } },
  });
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const product = await getProduct(slug);
  return { title: product?.name ?? "Producto" };
}

export default async function ProductDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const product = await getProduct(slug);
  if (!product) notFound();

  const savings = savingsPercent(product.retailPrice, product.wholesalePrice);
  const active = getActiveCampaign(product.campaigns);
  const committed = active ? committedUnits(active.orders) : 0;
  const pct = active ? progressPercent(committed, product.minUnits) : 0;
  const reached = active?.status === "REACHED";
  const expired = active ? isExpired(active.closesAt) : false;

  return (
    <div className="mx-auto max-w-5xl px-4 py-10">
      <Link
        href="/productos"
        className="mb-6 inline-flex items-center gap-1.5 text-sm text-muted-foreground transition-colors hover:text-foreground"
      >
        <ArrowLeft className="size-4" aria-hidden />
        Volver al catálogo
      </Link>

      <div className="grid gap-8 md:grid-cols-2">
        <div className="relative aspect-[4/3] w-full overflow-hidden rounded-lg border bg-muted">
          <Image
            src={product.imageUrl}
            alt={product.name}
            fill
            sizes="(max-width: 768px) 100vw, 50vw"
            className="object-cover"
            priority
          />
        </div>

        <div className="flex flex-col gap-5">
          <div>
            <p className="text-sm text-muted-foreground">
              {product.supplier.name} · {product.supplier.commune}
            </p>
            <h1 className="text-3xl font-semibold tracking-tight">{product.name}</h1>
            <p className="mt-1 text-muted-foreground">{product.unit}</p>
          </div>

          <p className="text-muted-foreground">{product.description}</p>

          <div className="flex items-baseline gap-3">
            <span className="text-3xl font-semibold">
              {formatCLP(product.wholesalePrice)}
            </span>
            {savings > 0 && (
              <>
                <span className="text-lg text-muted-foreground line-through">
                  {formatCLP(product.retailPrice)}
                </span>
                <Badge variant="secondary">Ahorra {savings}%</Badge>
              </>
            )}
          </div>

          <div className="rounded-lg border p-4">
            {active ? (
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-medium">
                    {reached ? "¡Mínimo alcanzado!" : "Pedido grupal abierto"}
                  </span>
                  <Badge variant={reached ? "default" : "secondary"}>
                    {committed} / {product.minUnits} unidades
                  </Badge>
                </div>
                <Progress value={pct} />
                <p className="text-sm text-muted-foreground">
                  {reached
                    ? "El pedido sigue abierto para sumar más unidades hasta la fecha de cierre."
                    : `Faltan ${Math.max(0, product.minUnits - committed)} unidades para activar el pedido.`}
                </p>
                <div className="flex items-center justify-between text-sm text-muted-foreground">
                  <span>
                    Cierra el{" "}
                    {active.closesAt.toLocaleDateString("es-CL", {
                      day: "numeric",
                      month: "long",
                      year: "numeric",
                    })}
                  </span>
                  {!expired && (
                    <span>
                      Cierra en <Countdown closesAt={active.closesAt.toISOString()} />
                    </span>
                  )}
                </div>
                {expired ? (
                  <p className="text-sm font-medium">
                    El plazo venció. Este pedido está en revisión por el administrador.
                  </p>
                ) : (
                  <Button asChild className="w-full">
                    <Link href={`/checkout/${active.id}`}>Unirme al pedido</Link>
                  </Button>
                )}
              </div>
            ) : (
              <p className="text-sm text-muted-foreground">
                No hay un pedido grupal activo para este producto en este momento.
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
