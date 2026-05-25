import type { Metadata } from "next";
import Link from "next/link";
import { prisma } from "@/lib/db";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { formatCLP } from "@/lib/format";
import { committedUnits, isExpired, progressPercent } from "@/lib/campaigns";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Panel" };

function Kpi({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="text-sm font-medium text-muted-foreground">{label}</CardTitle>
      </CardHeader>
      <CardContent>
        <p className="text-2xl font-semibold tracking-tight">{value}</p>
        {hint && <p className="mt-1 text-xs text-muted-foreground">{hint}</p>}
      </CardContent>
    </Card>
  );
}

export default async function DashboardPage() {
  const [confirmed, activeCount, okCount, failCount, activeCampaigns] = await Promise.all([
    prisma.order.aggregate({
      _sum: { totalAmount: true, conproFee: true },
      _count: true,
      where: { status: "CONFIRMED" },
    }),
    prisma.campaign.count({ where: { status: { in: ["OPEN", "REACHED"] } } }),
    prisma.campaign.count({ where: { status: "CLOSED_OK" } }),
    prisma.campaign.count({ where: { status: "CLOSED_FAIL" } }),
    prisma.campaign.findMany({
      where: { status: { in: ["OPEN", "REACHED"] } },
      include: { product: true, orders: true },
      orderBy: { closesAt: "asc" },
    }),
  ]);

  const gmv = confirmed._sum.totalAmount ?? 0;
  const commission = confirmed._sum.conproFee ?? 0;

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Panel</h1>
        <p className="mt-1 text-muted-foreground">Resumen de la operación de pedidos grupales.</p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Kpi label="GMV acumulado" value={formatCLP(gmv)} hint={`${confirmed._count} pedidos confirmados`} />
        <Kpi label="Comisión Conpro" value={formatCLP(commission)} hint="Margen sobre pedidos confirmados" />
        <Kpi label="Campañas activas" value={String(activeCount)} hint="Abiertas o con mínimo alcanzado" />
        <Kpi label="Cerradas (éxito / fallidas)" value={`${okCount} / ${failCount}`} hint="Histórico de campañas" />
      </div>

      <section>
        <div className="mb-3 flex items-center justify-between">
          <h2 className="font-medium">Campañas activas</h2>
          <Link href="/admin/campanas" className="text-sm text-muted-foreground hover:text-foreground">
            Ver todas
          </Link>
        </div>

        {activeCampaigns.length === 0 ? (
          <p className="rounded-lg border p-6 text-sm text-muted-foreground">
            No hay campañas activas.{" "}
            <Link href="/admin/campanas/nueva" className="underline">
              Crear una
            </Link>
            .
          </p>
        ) : (
          <div className="divide-y rounded-lg border">
            {activeCampaigns.map((c) => {
              const committed = committedUnits(c.orders);
              const expired = isExpired(c.closesAt);
              return (
                <Link
                  key={c.id}
                  href={`/admin/campanas/${c.id}`}
                  className="block px-4 py-3 transition-colors hover:bg-muted/40"
                >
                  <div className="flex items-center justify-between gap-4">
                    <div className="min-w-0">
                      <p className="truncate font-medium">{c.product.name}</p>
                      <p className="text-xs text-muted-foreground">
                        {committed} de {c.product.minUnits} unidades
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      {expired && <Badge variant="destructive">Vencida, requiere cierre</Badge>}
                      <Badge variant={c.status === "REACHED" ? "default" : "secondary"}>
                        {c.status === "REACHED" ? "Mínimo alcanzado" : "Abierta"}
                      </Badge>
                    </div>
                  </div>
                  <Progress className="mt-2" value={progressPercent(committed, c.product.minUnits)} />
                </Link>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
