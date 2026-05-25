import Link from "next/link";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { Package } from "lucide-react";
import { ADMIN_COOKIE, isValidToken } from "@/lib/auth";
import { logout } from "@/actions/admin";
import { Button } from "@/components/ui/button";

export const dynamic = "force-dynamic";

const navItems = [
  { href: "/admin", label: "Panel" },
  { href: "/admin/campanas", label: "Campañas" },
  { href: "/admin/productos", label: "Productos" },
  { href: "/admin/config", label: "Configuración" },
];

export default async function PanelLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  // Guard de defensa en profundidad (además del middleware).
  const token = (await cookies()).get(ADMIN_COOKIE)?.value;
  if (!(await isValidToken(token))) redirect("/admin/login");

  return (
    <div className="min-h-screen">
      <header className="border-b">
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between px-4">
          <div className="flex items-center gap-6">
            <Link href="/admin" className="flex items-center gap-2 font-semibold tracking-tight">
              <Package className="size-5" aria-hidden />
              <span>Conpro · Panel</span>
            </Link>
            <nav className="flex items-center gap-4 text-sm">
              {navItems.map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  className="text-muted-foreground transition-colors hover:text-foreground"
                >
                  {item.label}
                </Link>
              ))}
            </nav>
          </div>
          <div className="flex items-center gap-4">
            <Link
              href="/"
              className="text-sm text-muted-foreground transition-colors hover:text-foreground"
            >
              Ver sitio
            </Link>
            <form action={logout}>
              <Button type="submit" variant="outline" size="sm">
                Salir
              </Button>
            </form>
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-6xl px-4 py-8">{children}</main>
    </div>
  );
}
