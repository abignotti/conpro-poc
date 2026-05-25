# Conpro POC — Spec Doc

> Documento de especificación para construir una prueba de concepto de la plataforma web de Conpro usando Claude Code. El objetivo es validar empíricamente que el costo de desarrollo cotizado (142–200 UF, equivalente a ~$7,2M CLP en el Informe 2) está sobreestimado para el alcance funcional mínimo viable.

---

## 1. Contexto

Conpro es una iniciativa de compra colectiva mayorista que opera en Providencia, Santiago. Actualmente la operación se gestiona manualmente vía WhatsApp con ~100 clientes y 9 productos. El proyecto de escalamiento contempla migrar a una plataforma web que automatice el proceso de pedido grupal, pago y gestión.

Este POC **no busca ser un MVP de producción**. Busca demostrar que el flujo core del negocio (catálogo, pedido grupal con mínimo de compra, checkout, gestión administrativa) se puede construir en pocas horas con Claude Code, y por lo tanto el CAPEX de desarrollo real es significativamente menor al cotizado por las empresas de software externas.

### Audiencia del POC

- **Profesor del curso (Felipe Saavedra) y supervisor (Alan Piket)** como evidencia para el Informe Final de que el supuesto de CAPEX puede ajustarse a la baja.
- **Ricardo Melo (mandante)** como insumo para discutir el camino técnico real de implementación.
- **El propio autor (Agustín)** como ejercicio de validación de los supuestos del modelo financiero.

### Lo que el POC NO es

- No procesa pagos reales (la pasarela es un mock visual).
- No tiene autenticación robusta (admin con clave única por env var; clientes sin login).
- No envía notificaciones reales (los avisos quedan como toast en la UI o como log en consola).
- No reemplaza la operación actual de Conpro.

---

## 2. Stack técnico

| Capa | Tecnología | Razón |
|---|---|---|
| Framework | **Next.js 15 (App Router) + TypeScript** | Server components, server actions, una sola codebase para frontend y backend, deploy en Vercel sin config |
| Base de datos local | **SQLite** vía Prisma | Cero setup, archivo único en `prisma/dev.db`, suficiente para POC |
| Base de datos producción | **Postgres** (Vercel Postgres / Neon) | Migración trivial cambiando `provider` en `schema.prisma` |
| ORM | **Prisma** | Schema declarativo, migraciones automáticas, type-safety |
| UI | **Tailwind CSS + shadcn/ui** | Componentes copy-paste, look profesional sin diseño custom |
| Iconos | **lucide-react** | Pareja natural con shadcn |
| Validación | **Zod** | Schemas compartidos cliente/servidor |
| Deployment | **Vercel** | Conexión a repo GitHub, deploy automático en cada push |
| Repo | **GitHub** (cuenta universitaria) | Visibilidad para el profesor |

**Justificación del stack:** todo es gratis, todo se setea con `npx`, todo lo conoce Claude Code, y el resultado se ve moderno por defecto. No hay decisiones de infraestructura que demoren la POC.

---

## 3. Modelo de datos

Schema Prisma. Cinco entidades, sin sobreingeniería.

```prisma
// schema.prisma

generator client {
  provider = "prisma-client-js"
}

datasource db {
  provider = "sqlite" // cambiar a "postgresql" en producción
  url      = env("DATABASE_URL")
}

model Supplier {
  id        String    @id @default(cuid())
  name      String
  commune   String    // ej. "Pudahuel", "La Reina"
  products  Product[]
  createdAt DateTime  @default(now())
}

model Product {
  id              String     @id @default(cuid())
  name            String     // "Aceite de oliva", "Miel de ulmo", etc.
  description     String
  imageUrl        String     // ruta local en /public/products/...
  unit            String     // "5 L", "1 kg", "bandeja de 30"
  retailPrice     Int        // precio referencia supermercado, en CLP
  wholesalePrice  Int        // precio Conpro al cliente, en CLP
  supplierCost    Int        // costo al proveedor (para calcular margen)
  minUnits        Int        // unidades mínimas para gatillar el pedido grupal
  supplierId      String
  supplier        Supplier   @relation(fields: [supplierId], references: [id])
  campaigns       Campaign[]
  active          Boolean    @default(true)
}

// Una "campaña" es una instancia de pedido grupal abierta para un producto.
// Permite que un mismo producto se pueda ofrecer varias veces (semanal, mensual).
model Campaign {
  id            String          @id @default(cuid())
  productId     String
  product       Product         @relation(fields: [productId], references: [id])
  status        CampaignStatus  @default(OPEN)
  openedAt      DateTime        @default(now())
  closesAt      DateTime        // fecha límite para sumar pedidos
  closedAt      DateTime?
  orders        Order[]
}

enum CampaignStatus {
  OPEN          // recibiendo pedidos
  REACHED       // alcanzó el mínimo, sigue abierta hasta closesAt
  CLOSED_OK     // cerrada con éxito (se alcanzó el mínimo)
  CLOSED_FAIL   // cerrada sin éxito (no se alcanzó el mínimo)
}

model Order {
  id              String        @id @default(cuid())
  campaignId      String
  campaign        Campaign      @relation(fields: [campaignId], references: [id])
  customerName    String
  customerEmail   String
  customerPhone   String
  units           Int           // cuántas unidades pidió este cliente
  deliveryMethod  DeliveryMethod
  deliveryAddress String?       // requerido si DELIVERY
  pickupPoint     String?       // requerido si PICKUP (string libre para el POC)
  totalAmount     Int           // unidades * (wholesalePrice + deliveryFeePerUnit)
  conproFee       Int           // comisión que se queda Conpro (snapshot)
  status          OrderStatus   @default(CONFIRMED)
  createdAt       DateTime      @default(now())
}

enum DeliveryMethod {
  DELIVERY
  PICKUP
}

enum OrderStatus {
  CONFIRMED     // cliente confirmó en el checkout mock
  CANCELLED     // si la campaña cierra sin alcanzar mínimo
}

model AdminConfig {
  id                  String  @id @default("singleton")
  deliveryFeePerUnit  Int     @default(3380)  // costo por paquete, ref. Informe 2 tabla 3
  pickupFeePerUnit    Int     @default(2590)
  conproFeePercent    Float   @default(0.10)  // 10% como default ilustrativo
}
```

**Decisiones de diseño:**

- `supplierCost` se guarda pero **no se muestra al cliente** (es información interna para calcular el margen de Conpro en el dashboard).
- `conproFee` se snapshotea en cada Order para que cambios futuros en la config no afecten registros históricos.
- No hay tabla `Customer`: los datos del cliente viven en cada `Order`. Esto es deliberado para no introducir auth en el POC.
- No hay tabla `PickupPoint` como entidad: en el POC es un string libre. Cuando se quiera escalar, se promueve a tabla.

---

## 4. Datos seed

Los 9 productos reales documentados en el Informe 1, sección 1.1.2.

```typescript
// prisma/seed.ts
const suppliers = [
  { name: "Productor frambuesas Chimbarongo", commune: "Chimbarongo" },
  { name: "Carnes ahumadas artesanales",      commune: "La Reina" },
  { name: "Miel de ulmo Chiloé",              commune: "Pudahuel" },
  { name: "Huevos de campo",                  commune: "Las Condes" },
  { name: "Aceite de oliva",                  commune: "Pudahuel" },
  { name: "Gourmar",                          commune: "Las Condes" },
  { name: "Quesos Frutillar",                 commune: "La Reina" },
  { name: "Andes Plateau",                    commune: "Pudahuel" },
  { name: "Café de especialidad",             commune: "Providencia" },
];

const products = [
  // los 9 productos, con precios reales del Informe (ver sección 1.1.2 y Anexo VI Informe 1)
  // los precios retail son referenciales para mostrar el ahorro
  { name: "Frambuesas frescas",   unit: "1 kg",            wholesale: 6500,  retail: 9990,  minUnits: 20, ... },
  { name: "Carnes ahumadas",      unit: "paquete 500g",    wholesale: 8500,  retail: 12990, minUnits: 25, ... },
  { name: "Miel de ulmo Chiloé",  unit: "frasco 500g",     wholesale: 6900,  retail: 9500,  minUnits: 20, ... },
  { name: "Huevos de campo",      unit: "bandeja de 30",   wholesale: 8500,  retail: 13990, minUnits: 30, ... },
  { name: "Aceite de oliva",      unit: "bidón 5 L",       wholesale: 22000, retail: 34990, minUnits: 15, ... },
  { name: "Pescados y mariscos",  unit: "kilo mixto",      wholesale: 12000, retail: 17990, minUnits: 20, ... },
  { name: "Queso chanco",         unit: "1 kg",            wholesale: 9500,  retail: 13990, minUnits: 15, ... },
  { name: "Vinos Andes Plateau",  unit: "caja 6 botellas", wholesale: 45000, retail: 65000, minUnits: 10, ... },
  { name: "Café en grano",        unit: "1 kg",            wholesale: 13000, retail: 18990, minUnits: 12, ... },
];
```

> **Flag:** los precios `retail` y `supplierCost` exactos no están todos documentados en el informe. En el seed deben quedar como placeholders claramente marcados con un comentario `// TODO confirmar con Ricardo`. Los valores `wholesale` y `unit` sí están respaldados por el contexto del proyecto.

Las imágenes de producto van en `/public/products/<slug>.jpg`. Para el POC se pueden usar fotos genéricas de Unsplash o equivalentes con licencia libre, sin gastar tiempo en producción fotográfica.

---

## 5. Rutas y pantallas

### 5.1 Lado cliente (público, sin auth)

| Ruta | Pantalla | Descripción |
|---|---|---|
| `/` | Landing | Hero con propuesta de valor de Conpro, CTA "Ver productos disponibles", explicación corta de cómo funciona el pedido grupal (3 pasos) |
| `/productos` | Catálogo | Grid de los 9 productos. Cada card: foto, nombre, precio mayorista, precio retail tachado, badge de ahorro %, barra de progreso de la campaña activa, "Ver detalle" |
| `/productos/[slug]` | Detalle producto | Foto grande, descripción, proveedor, precio, **barra de progreso de unidades comprometidas vs. mínimo**, **contador regresivo hasta `closesAt`**, lista de últimas personas que se sumaron (solo primer nombre + inicial), botón "Unirme al pedido" |
| `/checkout/[campaignId]` | Checkout mock | Formulario: nombre, email, teléfono, cantidad de unidades, radio delivery/pickup, dirección o punto de retiro, resumen de orden con desglose (precio producto × unidades, fee de envío, total), botón "Confirmar (mock de pago)" |
| `/orden/[orderId]` | Confirmación | "Tu pedido fue registrado", estado actual de la campaña, qué pasa si se alcanza el mínimo o no, link a "Ver más productos" |

### 5.2 Lado admin (Ricardo)

Protección: middleware que valida `ADMIN_PASSWORD` desde env var contra cookie de sesión. Implementación más simple posible, sin NextAuth.

| Ruta | Pantalla | Descripción |
|---|---|---|
| `/admin/login` | Login | Un solo campo: contraseña. Setea cookie httpOnly. |
| `/admin` | Dashboard | KPIs: GMV acumulado, comisión Conpro acumulada, # de campañas activas, # de campañas exitosas vs fallidas. Lista de campañas activas con su % de avance |
| `/admin/campanas` | Listado campañas | Tabla con todas las campañas (filtros por estado), botón "Nueva campaña" |
| `/admin/campanas/nueva` | Crear campaña | Selector de producto + fecha de cierre. Crea una nueva instancia de `Campaign` |
| `/admin/campanas/[id]` | Detalle campaña | Datos de la campaña, tabla de pedidos asociados con nombre/email/teléfono/unidades/método de entrega, botones "Cerrar campaña con éxito" y "Cerrar sin alcanzar mínimo" |
| `/admin/productos` | Listado productos | Tabla de productos con toggle activo/inactivo, link a editar |
| `/admin/productos/[id]` | Editar producto | Form simple con todos los campos del modelo `Product` |
| `/admin/config` | Configuración | Form con los tres parámetros de `AdminConfig` |

---

## 6. Lógica de negocio crítica

### 6.1 Mecánica del pedido grupal

Una **campaña** es la ventana temporal durante la cual los clientes pueden sumarse a comprar un producto. Tiene un mínimo de unidades (`product.minUnits`) y una fecha de cierre (`campaign.closesAt`).

Estados y transiciones:

```
OPEN ──(suma unidades >= minUnits)──> REACHED
OPEN ──(closesAt llega sin alcanzar)──> CLOSED_FAIL
REACHED ──(closesAt llega o cierre manual)──> CLOSED_OK
```

- En `OPEN`: la barra de progreso muestra avance, los clientes pueden seguir sumándose.
- En `REACHED`: la campaña ya alcanzó el mínimo pero sigue abierta hasta `closesAt` para que se sumen más unidades. La UI muestra un estado "¡Mínimo alcanzado! Sigue abierto hasta X".
- En `CLOSED_OK`: pedidos confirmados, Ricardo coordina con el proveedor.
- En `CLOSED_FAIL`: todos los pedidos asociados pasan a `CANCELLED` (en el POC esto se hace con un script en el server action de cierre, no hay devoluciones reales).

El cálculo de unidades comprometidas se hace **al vuelo** sumando `units` de todas las `Order` con `status = CONFIRMED` asociadas a la campaña. No se cachea.

### 6.2 Cálculo del split en checkout

Mostrar al cliente:
```
Precio producto:     $X × unidades = $A
Fee de envío:        $Y × unidades = $B
─────────────────────────────────────
Total a pagar:                       $A + $B
```

Mostrar internamente al admin (no al cliente):
```
GMV (lo que paga el cliente):                      $A + $B
Costo al proveedor (supplierCost × unidades):      $C
Costo de despacho (fee × unidades):                $B
Comisión Conpro:                                   $A - $C
```

### 6.3 Generación de campañas

Para el POC, las campañas se crean **manualmente desde el admin**. No hay scheduler que las cree automáticamente. Esto es deliberado: el scheduler agrega complejidad sin agregar valor al argumento.

### 6.4 Cierre de campaña

Manual desde el admin. Hay un **botón explícito**, no se cierra automáticamente al pasar `closesAt`. Esto evita tener que correr cron jobs en Vercel y mantiene todo síncrono. En la lista de campañas se muestra un badge "vencida, requiere cierre" cuando `closesAt < now` y el estado sigue siendo OPEN o REACHED.

---

## 7. Estructura del repo

```
conpro-poc/
├── README.md                      # cómo levantar localmente y deployar a Vercel
├── SPEC.md                        # este documento
├── package.json
├── tsconfig.json
├── next.config.ts
├── tailwind.config.ts
├── .env.example                   # DATABASE_URL, ADMIN_PASSWORD
├── prisma/
│   ├── schema.prisma
│   ├── seed.ts
│   └── migrations/
├── public/
│   └── products/                  # imágenes de los 9 productos
├── src/
│   ├── app/
│   │   ├── layout.tsx
│   │   ├── page.tsx               # landing
│   │   ├── productos/
│   │   │   ├── page.tsx
│   │   │   └── [slug]/page.tsx
│   │   ├── checkout/
│   │   │   └── [campaignId]/page.tsx
│   │   ├── orden/
│   │   │   └── [orderId]/page.tsx
│   │   └── admin/
│   │       ├── layout.tsx         # guard de auth
│   │       ├── login/page.tsx
│   │       ├── page.tsx
│   │       ├── campanas/
│   │       ├── productos/
│   │       └── config/
│   ├── components/
│   │   ├── ui/                    # shadcn components
│   │   ├── ProductCard.tsx
│   │   ├── ProgressBar.tsx
│   │   ├── Countdown.tsx
│   │   └── CheckoutMock.tsx
│   ├── lib/
│   │   ├── db.ts                  # prisma client singleton
│   │   ├── auth.ts                # validación de cookie admin
│   │   ├── campaigns.ts           # lógica de progreso, estados
│   │   └── pricing.ts             # cálculo de splits
│   └── actions/
│       ├── orders.ts              # server action crear orden
│       └── admin.ts               # server actions admin
```

---

## 8. Plan de implementación incremental

El POC se construye en **5 hitos**. Cada hito deja un estado deployable y demoable. Si el tiempo aprieta, se corta en el hito que esté completo y se sigue después.

### Hito 1 — Esqueleto y modelo (30–45 min)
- Crear proyecto Next.js, instalar Prisma, Tailwind, shadcn.
- Definir `schema.prisma`, correr migración inicial.
- Escribir `prisma/seed.ts` con los 9 productos y 9 proveedores.
- Levantar localmente y verificar que la BD se popula con `npx prisma db seed`.

**Resultado:** repo inicial pusheado a GitHub, DB con datos reales.

### Hito 2 — Catálogo público (1 h)
- Landing simple con shadcn (`/`).
- Página de catálogo (`/productos`) leyendo de la DB.
- Página de detalle (`/productos/[slug]`) **sin** la mecánica de campaña aún (solo info estática).

**Resultado:** los 9 productos visibles, look profesional.

### Hito 3 — Mecánica de pedido grupal (1.5 h)
- Crear primera campaña desde una ruta admin mínima o desde el seed.
- Mostrar barra de progreso y countdown en la página de detalle.
- Implementar `/checkout/[campaignId]` con el form mock.
- Server action `createOrder` que valida, calcula split y crea la orden.
- Página `/orden/[orderId]` de confirmación.

**Resultado:** un cliente puede ver un producto, ver cuánto falta para el mínimo, sumarse y recibir confirmación.

### Hito 4 — Admin (1.5 h)
- Middleware de auth con cookie + env var.
- Login mínimo.
- Dashboard con KPIs calculados desde la DB.
- Listado y detalle de campañas.
- Botones de cierre manual de campaña con/sin éxito.
- CRUD básico de productos (al menos toggle activo/inactivo y edición de precios).

**Resultado:** Ricardo puede operar el flujo completo desde el admin.

### Hito 5 — Pulido y deploy (30–45 min)
- README con instrucciones de setup.
- Migrar `schema.prisma` a `postgresql` y conectar Vercel Postgres.
- Deploy a Vercel.
- Validar el flujo end-to-end en el deploy.

**Resultado:** URL pública demoable.

**Tiempo total estimado: 5–6 horas de trabajo con Claude Code.** Este número es lo que sustenta la tesis de la cotización.

---

## 9. Criterios de aceptación

Para considerar el POC terminado:

1. La landing carga, tiene una propuesta de valor clara, y el CTA lleva al catálogo.
2. El catálogo muestra los 9 productos reales con foto, precios y ahorro porcentual visible.
3. En el detalle de un producto se ve la barra de progreso de la campaña activa y el countdown a `closesAt`.
4. Un usuario puede completar el flujo `Ver producto → Unirme → Checkout → Confirmación` sin login, dejando una `Order` registrada en la BD.
5. El checkout mock muestra el desglose de precio + fee y dice claramente "esto es una simulación, no se cobra dinero".
6. El admin puede entrar con la contraseña del `.env`, ver KPIs y operar al menos: crear campaña, listar pedidos, cerrar campaña con éxito, cerrar campaña sin éxito.
7. Cuando una campaña se cierra sin alcanzar el mínimo, sus órdenes pasan a `CANCELLED`.
8. El sitio está deployado en Vercel y la URL es navegable desde cualquier red.
9. El repo en GitHub tiene un README que explica cómo correrlo localmente y cómo deployarlo.

---

## 10. Posibles extensiones (fuera del scope del POC)

Listado deliberado de lo que **no se construye** ahora pero podría agregarse después. Sirve también como argumento de "esto es lo siguiente que costaría agregar".

- **Pasarela de pago real** (Mercado Pago split payment o Fintoc débito directo).
- **Autenticación de clientes** con sesiones, recuperar pedidos antiguos, perfil.
- **Dashboard de proveedor** independiente para que cada proveedor vea solo sus ventas.
- **Notificaciones reales** por email (Resend) y WhatsApp (Twilio API o WhatsApp Cloud API).
- **Generación automática de campañas** con scheduler (Vercel Cron) según frecuencia configurable por producto.
- **Pickup points como entidad** con tabla propia, ubicación geográfica, capacidad, comisión por entrega.
- **Gestión de stock real** y reserva de unidades.
- **Facturación electrónica** integrada con SII.
- **Historial de compras del cliente** y recompra rápida.
- **Cadena de frío y trazabilidad** para perecibles (Cartera 3).
- **Multi-comuna**: configuración por comuna con catálogos diferenciados (Fase 2 del informe).
- **Multi-rol admin**: separar roles operador, contador, fundador.
- **Analytics**: dashboards con cohortes, retención, churn, CAC efectivo.
- **Integración con apps de administración de edificios** (ComunidadFeliz, Edifito) — modelo M1a del análisis previo.

Cada uno de estos puntos justifica horas adicionales de desarrollo. El POC base es el **piso**, no el techo, de lo que se necesita para operar.

---

## 11. Notas para Claude Code

- Usar **server components** por defecto, solo client components cuando hay interactividad (countdown, form de checkout).
- Usar **server actions** para mutaciones, no API routes.
- Para shadcn, instalar al menos: `button`, `card`, `input`, `label`, `form`, `table`, `dialog`, `badge`, `progress`, `select`, `textarea`, `toast`, `tabs`.
- Formateo de pesos chilenos: utilidad `formatCLP(n: number)` que devuelve `"$1.234.567"` (separador miles con punto, sin decimales).
- No usar emojis decorativos en la UI.
- Estilo visual sobrio, paleta neutra, evitar gradients y colores estridentes. El POC debe parecer una herramienta de trabajo, no un onboarding de fintech.
- Todos los textos en **español**.
- El POC se evalúa por completitud funcional y claridad, no por animaciones ni microinteracciones.
- En cualquier punto donde haya un dato no confirmado (precios retail, costos al proveedor exactos, fee al proveedor), dejar un comentario `// TODO confirmar con Ricardo` en el código en vez de inventar el valor.

---

## 12. Argumento del informe (lo que sustenta este POC)

Una vez completado, este POC permite afirmar en el Informe Final:

> El CAPEX de plataforma cotizado en 142–200 UF (~5,1M–7,2M CLP) por empresas externas considera un alcance funcional que excede lo estrictamente necesario para validar el modelo de Conpro en Fase 1. Una implementación que cubre el flujo crítico de catálogo, pedido grupal con mínimo de compra, checkout y gestión administrativa puede construirse en aproximadamente N horas usando herramientas modernas de desarrollo asistido por IA, lo que sugiere que el CAPEX para una primera versión funcional es del orden de M veces menor al cotizado. La cotización externa sigue siendo válida para una plataforma de calidad de producción con todas las extensiones requeridas en Fases 2 y 3, pero no para el MVP necesario para Fase 1.

Los valores N y M se completan con la data real del trabajo en Claude Code (horas efectivas registradas) y el valor por hora de mercado en Chile (~$30.000–$50.000 CLP/hora para desarrollo full-stack mid-senior).
