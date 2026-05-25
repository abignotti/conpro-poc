import type { Metadata } from "next";
import { prisma } from "@/lib/db";
import { ProductCard, type ProductCardData } from "@/components/ProductCard";
import { committedUnits, getActiveCampaign } from "@/lib/campaigns";

export const metadata: Metadata = {
  title: "Productos",
  description: "Catálogo de productos disponibles para compra colectiva.",
};

// Datos en vivo desde la BD: no cachear entre requests.
export const dynamic = "force-dynamic";

export default async function CatalogPage() {
  const products = await prisma.product.findMany({
    where: { active: true },
    include: {
      supplier: true,
      campaigns: { include: { orders: true } },
    },
    orderBy: { name: "asc" },
  });

  const cards: ProductCardData[] = products.map((p) => {
    const active = getActiveCampaign(p.campaigns);
    return {
      slug: p.slug,
      name: p.name,
      unit: p.unit,
      imageUrl: p.imageUrl,
      wholesalePrice: p.wholesalePrice,
      retailPrice: p.retailPrice,
      minUnits: p.minUnits,
      supplierCommune: p.supplier.commune,
      committed: active ? committedUnits(active.orders) : 0,
      hasActiveCampaign: Boolean(active),
      reached: active?.status === "REACHED",
    };
  });

  return (
    <div className="mx-auto max-w-6xl px-4 py-10">
      <header className="mb-8">
        <h1 className="text-3xl font-semibold tracking-tight">Productos disponibles</h1>
        <p className="mt-2 text-muted-foreground">
          Precios mayoristas frente al precio de referencia de supermercado. Súmate a
          un pedido grupal antes de que cierre.
        </p>
      </header>

      <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
        {cards.map((card) => (
          <ProductCard key={card.slug} product={card} />
        ))}
      </div>
    </div>
  );
}
