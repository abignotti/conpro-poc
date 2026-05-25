import type { Metadata } from "next";
import { prisma } from "@/lib/db";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { updateConfig } from "@/actions/admin";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Configuración" };

export default async function ConfigPage({
  searchParams,
}: {
  searchParams: Promise<{ saved?: string; error?: string }>;
}) {
  const { saved, error } = await searchParams;
  const config = await prisma.adminConfig.upsert({
    where: { id: "singleton" },
    update: {},
    create: { id: "singleton" },
  });

  return (
    <div className="max-w-xl space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Configuración</h1>
        <p className="mt-1 text-muted-foreground">Parámetros usados en el cálculo del checkout.</p>
      </div>

      {saved && (
        <p className="rounded-md border border-foreground/20 bg-muted px-3 py-2 text-sm">
          Configuración guardada.
        </p>
      )}
      {error && (
        <p className="rounded-md border border-destructive/50 bg-destructive/5 px-3 py-2 text-sm text-destructive">
          Revisa los valores ingresados.
        </p>
      )}

      <form action={updateConfig} className="space-y-5">
        <div className="grid gap-2">
          <Label htmlFor="deliveryFeePerUnit">Fee de despacho por unidad (CLP)</Label>
          <Input
            id="deliveryFeePerUnit"
            name="deliveryFeePerUnit"
            type="number"
            min={0}
            defaultValue={config.deliveryFeePerUnit}
            required
          />
        </div>

        <div className="grid gap-2">
          <Label htmlFor="pickupFeePerUnit">Fee de retiro por unidad (CLP)</Label>
          <Input
            id="pickupFeePerUnit"
            name="pickupFeePerUnit"
            type="number"
            min={0}
            defaultValue={config.pickupFeePerUnit}
            required
          />
        </div>

        <div className="grid gap-2">
          <Label htmlFor="conproFeePercent">Comisión Conpro (fracción, ej. 0.10 = 10%)</Label>
          <Input
            id="conproFeePercent"
            name="conproFeePercent"
            type="number"
            step="0.01"
            min={0}
            max={1}
            defaultValue={config.conproFeePercent}
            required
          />
          <p className="text-xs text-muted-foreground">
            Informativo. La comisión efectiva del POC se calcula como margen (precio mayorista −
            costo proveedor) por unidad.
          </p>
        </div>

        <Button type="submit">Guardar configuración</Button>
      </form>
    </div>
  );
}
