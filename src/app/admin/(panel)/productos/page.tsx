import type { Metadata } from "next";
import Link from "next/link";
import { prisma } from "@/lib/db";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { toggleProductActive } from "@/actions/admin";
import { formatCLP } from "@/lib/format";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Productos" };

export default async function AdminProductsPage({
  searchParams,
}: {
  searchParams: Promise<{ saved?: string }>;
}) {
  const { saved } = await searchParams;
  const products = await prisma.product.findMany({
    include: { supplier: true },
    orderBy: { name: "asc" },
  });

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-semibold tracking-tight">Productos</h1>

      {saved && (
        <p className="rounded-md border border-foreground/20 bg-muted px-3 py-2 text-sm">
          Cambios guardados.
        </p>
      )}

      <div className="rounded-lg border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Producto</TableHead>
              <TableHead>Proveedor</TableHead>
              <TableHead className="text-right">Mayorista</TableHead>
              <TableHead className="text-right">Mín.</TableHead>
              <TableHead>Estado</TableHead>
              <TableHead className="text-right">Acciones</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {products.map((p) => (
              <TableRow key={p.id}>
                <TableCell className="font-medium">{p.name}</TableCell>
                <TableCell className="text-sm text-muted-foreground">
                  {p.supplier.name} · {p.supplier.commune}
                </TableCell>
                <TableCell className="text-right tabular-nums">{formatCLP(p.wholesalePrice)}</TableCell>
                <TableCell className="text-right tabular-nums">{p.minUnits}</TableCell>
                <TableCell>
                  <Badge variant={p.active ? "secondary" : "outline"}>
                    {p.active ? "Activo" : "Inactivo"}
                  </Badge>
                </TableCell>
                <TableCell>
                  <div className="flex justify-end gap-2">
                    <form action={toggleProductActive}>
                      <input type="hidden" name="productId" value={p.id} />
                      <input type="hidden" name="active" value={String(p.active)} />
                      <Button type="submit" variant="outline" size="sm">
                        {p.active ? "Desactivar" : "Activar"}
                      </Button>
                    </form>
                    <Button asChild variant="ghost" size="sm">
                      <Link href={`/admin/productos/${p.id}`}>Editar</Link>
                    </Button>
                  </div>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}
