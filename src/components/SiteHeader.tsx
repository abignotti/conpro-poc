import Link from "next/link";
import { Package } from "lucide-react";

export function SiteHeader() {
  return (
    <header className="sticky top-0 z-40 border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60">
      <div className="mx-auto flex h-14 max-w-6xl items-center justify-between px-4">
        <Link href="/" className="flex items-center gap-2 font-semibold tracking-tight">
          <Package className="size-5" aria-hidden />
          <span>Conpro</span>
        </Link>
        <nav className="flex items-center gap-6 text-sm">
          <Link
            href="/productos"
            className="text-muted-foreground transition-colors hover:text-foreground"
          >
            Productos
          </Link>
          <Link
            href="/admin"
            className="text-muted-foreground transition-colors hover:text-foreground"
          >
            Admin
          </Link>
        </nav>
      </div>
    </header>
  );
}
