import Image from "next/image";
import Link from "next/link";
import { Card, CardContent, CardFooter } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { formatCLP, savingsPercent } from "@/lib/format";
import { progressPercent } from "@/lib/campaigns";

export type ProductCardData = {
  slug: string;
  name: string;
  unit: string;
  imageUrl: string;
  wholesalePrice: number;
  retailPrice: number;
  minUnits: number;
  supplierCommune: string;
  committed: number;
  hasActiveCampaign: boolean;
  reached: boolean;
};

export function ProductCard({ product }: { product: ProductCardData }) {
  const savings = savingsPercent(product.retailPrice, product.wholesalePrice);
  const pct = progressPercent(product.committed, product.minUnits);

  return (
    <Card className="flex flex-col overflow-hidden pt-0">
      <div className="relative aspect-[4/3] w-full overflow-hidden bg-muted">
        <Image
          src={product.imageUrl}
          alt={product.name}
          fill
          sizes="(max-width: 768px) 100vw, 33vw"
          className="object-cover"
        />
        {savings > 0 && (
          <Badge className="absolute left-3 top-3" variant="secondary">
            -{savings}%
          </Badge>
        )}
      </div>

      <CardContent className="flex flex-1 flex-col gap-3">
        <div>
          <p className="text-xs text-muted-foreground">{product.supplierCommune}</p>
          <h3 className="font-medium leading-tight">{product.name}</h3>
          <p className="text-sm text-muted-foreground">{product.unit}</p>
        </div>

        <div className="flex items-baseline gap-2">
          <span className="text-lg font-semibold">{formatCLP(product.wholesalePrice)}</span>
          {savings > 0 && (
            <span className="text-sm text-muted-foreground line-through">
              {formatCLP(product.retailPrice)}
            </span>
          )}
        </div>

        <div className="mt-auto space-y-1.5">
          {product.hasActiveCampaign ? (
            <>
              <Progress value={pct} />
              <div className="flex justify-between text-xs text-muted-foreground">
                <span>
                  {product.committed} de {product.minUnits} unidades
                </span>
                <span>{product.reached ? "Mínimo alcanzado" : "Abierta"}</span>
              </div>
            </>
          ) : (
            <p className="text-xs text-muted-foreground">Sin pedido grupal activo</p>
          )}
        </div>
      </CardContent>

      <CardFooter>
        <Button asChild variant="outline" className="w-full">
          <Link href={`/productos/${product.slug}`}>Ver detalle</Link>
        </Button>
      </CardFooter>
    </Card>
  );
}
