import { PrismaClient, CampaignStatus, DeliveryMethod } from "@prisma/client";

const prisma = new PrismaClient();

// =============================================================================
// PLACEHOLDERS — los precios `retail` y `supplierCost` exactos no están todos
// documentados en el informe. Los valores `wholesale`, `unit` y `minUnits` sí
// están respaldados por el contexto del proyecto (Informe 1, sec. 1.1.2).
// TODO confirmar con Ricardo: todos los `supplierCost` y los `retail` marcados.
// =============================================================================

const suppliers = [
  { name: "Productor frambuesas Chimbarongo", commune: "Chimbarongo" },
  { name: "Carnes ahumadas artesanales", commune: "La Reina" },
  { name: "Miel de ulmo Chiloé", commune: "Pudahuel" },
  { name: "Huevos de campo", commune: "Las Condes" },
  { name: "Aceite de oliva", commune: "Pudahuel" },
  { name: "Gourmar", commune: "Las Condes" },
  { name: "Quesos Frutillar", commune: "La Reina" },
  { name: "Andes Plateau", commune: "Pudahuel" },
  { name: "Café de especialidad", commune: "Providencia" },
];

type SeedProduct = {
  slug: string;
  name: string;
  description: string;
  unit: string;
  wholesalePrice: number;
  retailPrice: number; // TODO confirmar con Ricardo (referencial)
  supplierCost: number; // TODO confirmar con Ricardo (placeholder)
  minUnits: number;
  supplierName: string;
};

const products: SeedProduct[] = [
  {
    slug: "frambuesas-frescas",
    name: "Frambuesas frescas",
    description: "Frambuesas frescas de temporada, cultivadas en Chimbarongo. Calidad de exportación.",
    unit: "1 kg",
    wholesalePrice: 6500,
    retailPrice: 9990,
    supplierCost: 4500,
    minUnits: 20,
    supplierName: "Productor frambuesas Chimbarongo",
  },
  {
    slug: "carnes-ahumadas",
    name: "Carnes ahumadas",
    description: "Carnes ahumadas artesanales, elaboración tradicional sin aditivos.",
    unit: "paquete 500 g",
    wholesalePrice: 8500,
    retailPrice: 12990,
    supplierCost: 6000,
    minUnits: 25,
    supplierName: "Carnes ahumadas artesanales",
  },
  {
    slug: "miel-de-ulmo",
    name: "Miel de ulmo Chiloé",
    description: "Miel de ulmo pura de Chiloé, cosecha de bosque nativo.",
    unit: "frasco 500 g",
    wholesalePrice: 6900,
    retailPrice: 9500,
    supplierCost: 4800,
    minUnits: 20,
    supplierName: "Miel de ulmo Chiloé",
  },
  {
    slug: "huevos-de-campo",
    name: "Huevos de campo",
    description: "Huevos de campo de gallinas libres. Bandeja de 30 unidades.",
    unit: "bandeja de 30",
    wholesalePrice: 8500,
    retailPrice: 13990,
    supplierCost: 5800,
    minUnits: 30,
    supplierName: "Huevos de campo",
  },
  {
    slug: "aceite-de-oliva",
    name: "Aceite de oliva",
    description: "Aceite de oliva extra virgen, primera presión en frío.",
    unit: "bidón 5 L",
    wholesalePrice: 22000,
    retailPrice: 34990,
    supplierCost: 16000,
    minUnits: 15,
    supplierName: "Aceite de oliva",
  },
  {
    slug: "pescados-y-mariscos",
    name: "Pescados y mariscos",
    description: "Selección de pescados y mariscos frescos. Kilo mixto.",
    unit: "kilo mixto",
    wholesalePrice: 12000,
    retailPrice: 17990,
    supplierCost: 8500,
    minUnits: 20,
    supplierName: "Gourmar",
  },
  {
    slug: "queso-chanco",
    name: "Queso chanco",
    description: "Queso chanco maduro, producción del sur de Chile.",
    unit: "1 kg",
    wholesalePrice: 9500,
    retailPrice: 13990,
    supplierCost: 6800,
    minUnits: 15,
    supplierName: "Quesos Frutillar",
  },
  {
    slug: "vinos-andes-plateau",
    name: "Vinos Andes Plateau",
    description: "Vinos Andes Plateau, caja de 6 botellas seleccionadas.",
    unit: "caja 6 botellas",
    wholesalePrice: 45000,
    retailPrice: 65000,
    supplierCost: 33000,
    minUnits: 10,
    supplierName: "Andes Plateau",
  },
  {
    slug: "cafe-en-grano",
    name: "Café en grano",
    description: "Café de especialidad en grano, tueste medio.",
    unit: "1 kg",
    wholesalePrice: 13000,
    retailPrice: 18990,
    supplierCost: 9000,
    minUnits: 12,
    supplierName: "Café de especialidad",
  },
];

function daysFromNow(days: number): Date {
  return new Date(Date.now() + days * 24 * 60 * 60 * 1000);
}

// Órdenes de ejemplo para poblar barras de progreso (slug -> lista de unidades).
const sampleOrders: Record<string, number[]> = {
  "frambuesas-frescas": [3, 5, 4], // 12 / 20 (OPEN)
  "aceite-de-oliva": [2, 3, 3], // 8 / 15 (OPEN)
  "cafe-en-grano": [4, 5, 3], // 12 / 12 (REACHED)
};

const customerSamples = [
  { name: "María González", email: "maria.g@example.cl", phone: "+56 9 1111 1111" },
  { name: "Juan Pérez", email: "juan.p@example.cl", phone: "+56 9 2222 2222" },
  { name: "Camila Rojas", email: "camila.r@example.cl", phone: "+56 9 3333 3333" },
];

const DELIVERY_FEE_PER_UNIT = 3380; // default AdminConfig (DELIVERY)

async function main() {
  // Limpiar en orden por las FKs.
  await prisma.order.deleteMany();
  await prisma.campaign.deleteMany();
  await prisma.product.deleteMany();
  await prisma.supplier.deleteMany();

  // Config singleton.
  await prisma.adminConfig.upsert({
    where: { id: "singleton" },
    update: {},
    create: { id: "singleton" },
  });

  // Proveedores.
  const supplierIdByName = new Map<string, string>();
  for (const s of suppliers) {
    const created = await prisma.supplier.create({ data: s });
    supplierIdByName.set(s.name, created.id);
  }

  // Productos + una campaña abierta por producto + órdenes de ejemplo.
  for (const p of products) {
    const supplierId = supplierIdByName.get(p.supplierName);
    if (!supplierId) throw new Error(`Proveedor no encontrado: ${p.supplierName}`);

    const product = await prisma.product.create({
      data: {
        slug: p.slug,
        name: p.name,
        description: p.description,
        imageUrl: `/products/${p.slug}.jpg`,
        unit: p.unit,
        wholesalePrice: p.wholesalePrice,
        retailPrice: p.retailPrice,
        supplierCost: p.supplierCost,
        minUnits: p.minUnits,
        supplierId,
      },
    });

    const units = sampleOrders[p.slug] ?? [];
    const committed = units.reduce((a, b) => a + b, 0);
    const reached = committed >= p.minUnits;

    const campaign = await prisma.campaign.create({
      data: {
        productId: product.id,
        closesAt: daysFromNow(10),
        status: reached ? CampaignStatus.REACHED : CampaignStatus.OPEN,
      },
    });

    for (let i = 0; i < units.length; i++) {
      const c = customerSamples[i % customerSamples.length];
      const u = units[i];
      await prisma.order.create({
        data: {
          campaignId: campaign.id,
          customerName: c.name,
          customerEmail: c.email,
          customerPhone: c.phone,
          units: u,
          deliveryMethod: DeliveryMethod.DELIVERY,
          deliveryAddress: "Av. Providencia 1234, Providencia",
          totalAmount: u * (p.wholesalePrice + DELIVERY_FEE_PER_UNIT),
          conproFee: u * (p.wholesalePrice - p.supplierCost),
        },
      });
    }
  }

  const [supplierCount, productCount, campaignCount, orderCount] = await Promise.all([
    prisma.supplier.count(),
    prisma.product.count(),
    prisma.campaign.count(),
    prisma.order.count(),
  ]);

  console.log(
    `Seed OK → ${supplierCount} proveedores, ${productCount} productos, ${campaignCount} campañas, ${orderCount} órdenes.`,
  );
}

main()
  .then(async () => {
    await prisma.$disconnect();
  })
  .catch(async (e) => {
    console.error(e);
    await prisma.$disconnect();
    process.exit(1);
  });
