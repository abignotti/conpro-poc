import type { Metadata } from "next";
import Link from "next/link";
import type { CampaignStatus, Prisma } from "@prisma/client";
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
import { CAMPAIGN_STATUS_LABEL, committedUnits, isExpired } from "@/lib/campaigns";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Campañas" };

const FILTERS: { key: string; label: string; status?: CampaignStatus }[] = [
  { key: "all", label: "Todas" },
  { key: "OPEN", label: "Abiertas", status: "OPEN" },
  { key: "REACHED", label: "Mínimo alcanzado", status: "REACHED" },
  { key: "CLOSED_OK", label: "Cerradas con éxito", status: "CLOSED_OK" },
  { key: "CLOSED_FAIL", label: "Cerradas sin mínimo", status: "CLOSED_FAIL" },
];

function statusVariant(status: CampaignStatus) {
  if (status === "REACHED" || status === "CLOSED_OK") return "default" as const;
  if (status === "CLOSED_FAIL") return "outline" as const;
  return "secondary" as const;
}

export default async function CampaignsPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string }>;
}) {
  const { status } = await searchParams;
  const active = FILTERS.find((f) => f.key === status) ?? FILTERS[0];
  const where: Prisma.CampaignWhereInput = active.status ? { status: active.status } : {};

  const campaigns = await prisma.campaign.findMany({
    where,
    include: { product: true, orders: true },
    orderBy: { openedAt: "desc" },
  });

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold tracking-tight">Campañas</h1>
        <Button asChild>
          <Link href="/admin/campanas/nueva">Nueva campaña</Link>
        </Button>
      </div>

      <div className="flex flex-wrap gap-2">
        {FILTERS.map((f) => (
          <Link
            key={f.key}
            href={f.key === "all" ? "/admin/campanas" : `/admin/campanas?status=${f.key}`}
            className={`rounded-full border px-3 py-1 text-sm transition-colors ${
              active.key === f.key
                ? "border-foreground bg-foreground text-background"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            {f.label}
          </Link>
        ))}
      </div>

      <div className="rounded-lg border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Producto</TableHead>
              <TableHead>Estado</TableHead>
              <TableHead className="text-right">Avance</TableHead>
              <TableHead>Cierre</TableHead>
              <TableHead className="text-right">Acción</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {campaigns.length === 0 ? (
              <TableRow>
                <TableCell colSpan={5} className="py-8 text-center text-muted-foreground">
                  No hay campañas en este filtro.
                </TableCell>
              </TableRow>
            ) : (
              campaigns.map((c) => {
                const committed = committedUnits(c.orders);
                const overdue =
                  isExpired(c.closesAt) && (c.status === "OPEN" || c.status === "REACHED");
                return (
                  <TableRow key={c.id}>
                    <TableCell className="font-medium">{c.product.name}</TableCell>
                    <TableCell>
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge variant={statusVariant(c.status)}>
                          {CAMPAIGN_STATUS_LABEL[c.status]}
                        </Badge>
                        {overdue && <Badge variant="destructive">Vencida</Badge>}
                      </div>
                    </TableCell>
                    <TableCell className="text-right tabular-nums">
                      {committed} / {c.product.minUnits}
                    </TableCell>
                    <TableCell className="text-muted-foreground">
                      {c.closesAt.toLocaleDateString("es-CL", {
                        day: "2-digit",
                        month: "2-digit",
                        year: "numeric",
                      })}
                    </TableCell>
                    <TableCell className="text-right">
                      <Link
                        href={`/admin/campanas/${c.id}`}
                        className="text-sm underline-offset-4 hover:underline"
                      >
                        Ver
                      </Link>
                    </TableCell>
                  </TableRow>
                );
              })
            )}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}
