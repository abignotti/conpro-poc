# Conpro — POC de plataforma de compra colectiva

Prueba de concepto de la plataforma web de Conpro: catálogo, **pedido grupal con mínimo de compra**, checkout simulado y panel de administración. El objetivo es validar empíricamente que el costo de desarrollo de una primera versión funcional (Fase 1) es muy inferior al CAPEX cotizado por proveedores externos (142–200 UF). Ver [`SPEC.md`](./SPEC.md) para la especificación completa.

> Esto **no** es un producto de producción: el pago es un mock visual, no hay autenticación de clientes y no se envían notificaciones reales.

## Stack

- **Next.js 16** (App Router) + **TypeScript** — server components y server actions.
- **Prisma 6** sobre **SQLite** en local (archivo `prisma/dev.db`); **Postgres** en producción.
- **Tailwind CSS v4 + shadcn/ui** (estilo `radix-nova`, base neutral), **lucide-react**, fuente **Geist** (local).
- **Zod** para validación compartida.
- Deploy en **Vercel**.

## Requisitos

- **Node.js 22 LTS.** ⚠️ El build de Next 16 falla en Node 25; usa Node 22. El repo incluye `.nvmrc`:
  ```bash
  nvm install 22 && nvm use 22
  ```

## Puesta en marcha local

```bash
# 1. Dependencias
npm install

# 2. Variables de entorno
cp .env.example .env
#    DATABASE_URL ya apunta a SQLite local. Ajusta ADMIN_PASSWORD si quieres.

# 3. Base de datos: migración + datos de ejemplo (9 productos, 9 proveedores, campañas)
npx prisma migrate dev
npm run db:seed        # opcional; migrate dev ya ejecuta el seed la primera vez

# 4. Levantar
npm run dev            # http://localhost:3000
```

### Accesos

- **Sitio público:** `http://localhost:3000`
- **Panel admin:** `http://localhost:3000/admin` — contraseña = valor de `ADMIN_PASSWORD` (`conpro-admin` por defecto).

### Scripts útiles

| Script | Acción |
|---|---|
| `npm run dev` | Servidor de desarrollo |
| `npm run build` | Build de producción (`prisma generate && next build`) |
| `npm run db:seed` | Repuebla la BD con los datos de demo (resetea órdenes/campañas) |
| `npm run db:reset` | Resetea la BD completa y vuelve a migrar + seed |

> Nota: no corras `npm run build` con el dev server levantado — comparten `.next` y el dev se cae.

## Estructura

```
src/
├── app/
│   ├── (site)/            # sitio público (landing, productos, checkout, orden)
│   └── admin/             # login + (panel) protegido por proxy y guard de layout
├── components/            # UI compartida + componentes de shadcn en ui/
├── lib/                   # db (Prisma), auth, pricing, campaigns, format
├── actions/              # server actions (orders, admin)
└── proxy.ts              # guard de /admin/* (convención "proxy" de Next 16)
prisma/                   # schema.prisma, migrations, seed.ts
```

### Lógica de negocio clave

- **Campaña**: instancia de pedido grupal de un producto, con mínimo de unidades y fecha de cierre. Estados: `OPEN → REACHED → CLOSED_OK | CLOSED_FAIL`.
- La transición `OPEN → REACHED` ocurre automáticamente al crear una orden que alcanza el mínimo.
- El **cierre es manual** desde el admin. Al cerrar sin mínimo, las órdenes pasan a `CANCELLED`.
- **Comisión Conpro** = margen `(precio mayorista − costo proveedor) × unidades`, snapshot en cada orden.

## Deploy a Vercel + Postgres (Neon)

SQLite no sirve en Vercel (filesystem efímero). Para producción se usa Postgres:

1. **Crear base Postgres** en [Neon](https://neon.tech) (o Vercel Postgres) y copiar la connection string.
2. **Cambiar el provider** en `prisma/schema.prisma`:
   ```prisma
   datasource db {
     provider = "postgresql"   // antes: "sqlite"
     url      = env("DATABASE_URL")
   }
   ```
3. **Crear el esquema en Postgres y sembrar** (sin migraciones SQLite):
   ```bash
   rm -rf prisma/migrations
   DATABASE_URL="<neon-url>" npx prisma db push   # crea las tablas en Neon
   DATABASE_URL="<neon-url>" npm run db:seed       # carga los datos de ejemplo
   ```
4. **Push a GitHub** e importar el repo en Vercel.
5. En Vercel, configurar **Environment Variables**:
   - `DATABASE_URL` = connection string de Neon.
   - `ADMIN_PASSWORD` = contraseña del panel.
6. Build command por defecto (`npm run build`, que corre `prisma generate`). Node 22 queda fijado por `engines` en `package.json`.

## Fuera de alcance del POC

Pasarela de pago real, auth de clientes, notificaciones (email/WhatsApp), generación automática de campañas, gestión de stock, facturación SII, multi-comuna. Ver sección 10 de `SPEC.md`.
