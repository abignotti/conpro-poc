import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { prisma } from "@/lib/db";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { updateProduct } from "@/actions/admin";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Editar producto" };

const selectClass =
  "flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-xs outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50";

export default async function EditProductPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ error?: string }>;
}) {
  const { id } = await params;
  const { error } = await searchParams;

  const [product, suppliers] = await Promise.all([
    prisma.product.findUnique({ where: { id } }),
    prisma.supplier.findMany({ orderBy: { name: "asc" } }),
  ]);
  if (!product) notFound();

  return (
    <div className="max-w-2xl space-y-6">
      <Link
        href="/admin/productos"
        className="inline-flex items-center gap-1.5 text-sm text-muted-foreground transition-colors hover:text-foreground"
      >
        <ArrowLeft className="size-4" aria-hidden />
        Volver a productos
      </Link>

      <h1 className="text-2xl font-semibold tracking-tight">Editar producto</h1>

      {error && (
        <p className="rounded-md border border-destructive/50 bg-destructive/5 px-3 py-2 text-sm text-destructive">
          Revisa los campos: hay valores inválidos.
        </p>
      )}

      <form action={updateProduct} className="space-y-5">
        <input type="hidden" name="id" value={product.id} />

        <div className="grid gap-2">
          <Label htmlFor="name">Nombre</Label>
          <Input id="name" name="name" defaultValue={product.name} required />
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="grid gap-2">
            <Label htmlFor="slug">Slug (URL)</Label>
            <Input id="slug" name="slug" defaultValue={product.slug} required />
          </div>
          <div className="grid gap-2">
            <Label htmlFor="unit">Unidad</Label>
            <Input id="unit" name="unit" defaultValue={product.unit} required />
          </div>
        </div>

        <div className="grid gap-2">
          <Label htmlFor="description">Descripción</Label>
          <Textarea id="description" name="description" defaultValue={product.description} rows={3} required />
        </div>

        <div className="grid gap-2">
          <Label htmlFor="imageUrl">Imagen (ruta)</Label>
          <Input id="imageUrl" name="imageUrl" defaultValue={product.imageUrl} required />
        </div>

        <div className="grid gap-4 sm:grid-cols-3">
          <div className="grid gap-2">
            <Label htmlFor="wholesalePrice">Precio mayorista</Label>
            <Input id="wholesalePrice" name="wholesalePrice" type="number" min={0} defaultValue={product.wholesalePrice} required />
          </div>
          <div className="grid gap-2">
            <Label htmlFor="retailPrice">Precio retail</Label>
            <Input id="retailPrice" name="retailPrice" type="number" min={0} defaultValue={product.retailPrice} required />
          </div>
          <div className="grid gap-2">
            <Label htmlFor="supplierCost">Costo proveedor</Label>
            <Input id="supplierCost" name="supplierCost" type="number" min={0} defaultValue={product.supplierCost} required />
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="grid gap-2">
            <Label htmlFor="minUnits">Mínimo de unidades</Label>
            <Input id="minUnits" name="minUnits" type="number" min={1} defaultValue={product.minUnits} required />
          </div>
          <div className="grid gap-2">
            <Label htmlFor="supplierId">Proveedor</Label>
            <select id="supplierId" name="supplierId" defaultValue={product.supplierId} className={selectClass} required>
              {suppliers.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" name="active" defaultChecked={product.active} className="size-4" />
          Producto activo (visible en el catálogo)
        </label>

        <div className="flex gap-3">
          <Button type="submit">Guardar cambios</Button>
          <Button asChild variant="ghost">
            <Link href="/admin/productos">Cancelar</Link>
          </Button>
        </div>
      </form>
    </div>
  );
}
