import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { prisma } from "@/lib/db";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { createCampaign } from "@/actions/admin";
import { formatCLP } from "@/lib/format";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Nueva campaña" };

const fieldClass =
  "flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-xs outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50";

export default async function NewCampaignPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const { error } = await searchParams;
  const products = await prisma.product.findMany({
    where: { active: true },
    orderBy: { name: "asc" },
  });

  const defaultCloses = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000)
    .toISOString()
    .slice(0, 16);

  return (
    <div className="max-w-xl space-y-6">
      <Link
        href="/admin/campanas"
        className="inline-flex items-center gap-1.5 text-sm text-muted-foreground transition-colors hover:text-foreground"
      >
        <ArrowLeft className="size-4" aria-hidden />
        Volver a campañas
      </Link>

      <h1 className="text-2xl font-semibold tracking-tight">Nueva campaña</h1>

      {error && (
        <p className="rounded-md border border-destructive/50 bg-destructive/5 px-3 py-2 text-sm text-destructive">
          Revisa los datos: selecciona un producto y una fecha de cierre válida.
        </p>
      )}

      <form action={createCampaign} className="space-y-5">
        <div className="grid gap-2">
          <Label htmlFor="productId">Producto</Label>
          <select id="productId" name="productId" required defaultValue="" className={fieldClass}>
            <option value="" disabled>
              Selecciona un producto…
            </option>
            {products.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name} · mín. {p.minUnits} · {formatCLP(p.wholesalePrice)}
              </option>
            ))}
          </select>
        </div>

        <div className="grid gap-2">
          <Label htmlFor="closesAt">Fecha y hora de cierre</Label>
          <input
            id="closesAt"
            name="closesAt"
            type="datetime-local"
            required
            defaultValue={defaultCloses}
            className={fieldClass}
          />
        </div>

        <Button type="submit">Crear campaña</Button>
      </form>
    </div>
  );
}
