import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Search, Users, PackageCheck } from "lucide-react";

const steps = [
  {
    icon: Search,
    title: "1. Elige un producto",
    desc: "Revisa el catálogo y mira el precio mayorista frente al precio de supermercado.",
  },
  {
    icon: Users,
    title: "2. Súmate al pedido grupal",
    desc: "Indica cuántas unidades quieres. Cada producto necesita un mínimo de compradores para activarse.",
  },
  {
    icon: PackageCheck,
    title: "3. Se alcanza el mínimo y se despacha",
    desc: "Cuando el grupo llega al mínimo, Conpro coordina con el proveedor y coordina la entrega.",
  },
];

export default function LandingPage() {
  return (
    <div className="mx-auto max-w-6xl px-4">
      <section className="flex flex-col items-start gap-6 py-16 md:py-24">
        <span className="rounded-full border px-3 py-1 text-xs text-muted-foreground">
          Compra colectiva mayorista · Providencia
        </span>
        <h1 className="max-w-2xl text-4xl font-semibold tracking-tight md:text-5xl">
          Precios mayoristas, comprando en grupo.
        </h1>
        <p className="max-w-xl text-lg text-muted-foreground">
          Conpro junta a vecinos para comprar directo a productores. Al sumar
          pedidos se alcanza el volumen mayorista y todos acceden a un mejor precio.
        </p>
        <div className="flex gap-3">
          <Button asChild size="lg">
            <Link href="/productos">Ver productos disponibles</Link>
          </Button>
        </div>
      </section>

      <section className="border-t py-12">
        <h2 className="text-sm font-medium uppercase tracking-wide text-muted-foreground">
          Cómo funciona
        </h2>
        <div className="mt-6 grid gap-8 md:grid-cols-3">
          {steps.map((step) => (
            <div key={step.title} className="flex flex-col gap-3">
              <step.icon className="size-6 text-muted-foreground" aria-hidden />
              <h3 className="font-medium">{step.title}</h3>
              <p className="text-sm text-muted-foreground">{step.desc}</p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
