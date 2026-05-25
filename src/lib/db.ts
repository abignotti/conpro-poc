import { PrismaClient } from "@prisma/client";

// Singleton del cliente Prisma. En dev, Next reinicia módulos en cada cambio;
// reutilizar la instancia evita agotar conexiones.
const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

export const prisma = globalForPrisma.prisma ?? new PrismaClient();

if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = prisma;
