import type { Metadata } from "next";
import { Package } from "lucide-react";
import { LoginForm } from "@/components/admin/LoginForm";

export const metadata: Metadata = { title: "Acceso admin" };

export default async function AdminLoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string }>;
}) {
  const { next } = await searchParams;

  return (
    <div className="flex min-h-screen items-center justify-center px-4">
      <div className="w-full max-w-sm">
        <div className="mb-6 flex items-center gap-2 font-semibold tracking-tight">
          <Package className="size-5" aria-hidden />
          <span>Conpro · Panel</span>
        </div>
        <h1 className="text-xl font-semibold tracking-tight">Acceso administrador</h1>
        <p className="mt-1 mb-6 text-sm text-muted-foreground">
          Ingresa la contraseña del panel para gestionar campañas, pedidos y productos.
        </p>
        <LoginForm next={next ?? "/admin"} />
      </div>
    </div>
  );
}
