// Auth mínima del admin: una sola contraseña por env var (ADMIN_PASSWORD).
// Este módulo es PURO (sin next/headers ni prisma) para poder importarse tanto
// desde el middleware (Edge) como desde server components/actions (Node).

export const ADMIN_COOKIE = "conpro_admin";

// Token de sesión = SHA-256 de la contraseña (para no guardar la clave en claro
// en la cookie). crypto.subtle existe tanto en Edge como en Node 22.
export async function sessionToken(password: string): Promise<string> {
  const data = new TextEncoder().encode(`conpro:${password}`);
  const digest = await crypto.subtle.digest("SHA-256", data);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

export async function isValidToken(token: string | undefined | null): Promise<boolean> {
  const password = process.env.ADMIN_PASSWORD;
  if (!password || !token) return false;
  const expected = await sessionToken(password);
  return token === expected;
}
