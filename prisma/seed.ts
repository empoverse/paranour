import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();

async function main() {
  const password = await bcrypt.hash(process.env.ADMIN_PASSWORD || "ChangeMe!znature", 10);
  await prisma.user.upsert({
    where: { email: "admin@znature.ma" },
    update: {
      password,
      role: "admin",
      active: true,
      permissions: ["all"],
    },
    create: {
      email: "admin@znature.ma",
      name: "paranour",
      password,
      role: "admin",
      active: true,
      permissions: ["all"],
    },
  });

  const soins = await prisma.category.upsert({
    where: { slug: "soins" },
    update: {},
    create: { name: "Soins", slug: "soins", level: 1 },
  });
  const visage = await prisma.category.upsert({
    where: { slug: "visage" },
    update: {},
    create: { name: "Visage", slug: "visage", level: 2, parentId: soins.id },
  });
  const huiles = await prisma.category.upsert({
    where: { slug: "huiles-visage" },
    update: {},
    create: { name: "Huiles visage", slug: "huiles-visage", level: 3, parentId: visage.id },
  });

  const brand =
    (await prisma.brand.findFirst({ where: { name: "paranour" } })) ||
    (await prisma.brand.create({
      data: {
        name: "paranour",
        image: "/images/logo/logo.png",
      },
    }));

  const existing = await prisma.product.findUnique({ where: { slug: "huile-dargan-vierge" } });
  if (!existing) {
    await prisma.product.create({
      data: {
        name: "Huile d'argan vierge",
        slug: "huile-dargan-vierge",
        description:
          "Huile d'argan pressée à froid. Nourrit la peau et les cheveux. Sélection paranour, Tétouan.",
        price: 180,
        discount: 20,
        stock: 24,
        isNew: true,
        isPublished: true,
        categoryId: huiles.id,
        brandId: brand.id,
        image:
          "https://images.unsplash.com/photo-1608571423902-eed4a5ad8108?auto=format&fit=crop&w=1200&q=80",
        images: {
          create: [
            {
              url: "https://images.unsplash.com/photo-1608571423902-eed4a5ad8108?auto=format&fit=crop&w=1200&q=80",
            },
          ],
        },
      },
    });
  }

  const svc = await prisma.service.findFirst({ where: { title: "Rituel visage" } });
  if (!svc) {
    await prisma.service.create({
      data: {
        title: "Rituel visage",
        details: "Diagnostic peau et rituel personnalisé en atelier, 45 min.",
        price: 250,
      },
    });
  }
}

main()
  .then(() => prisma.$disconnect())
  .catch(async (e) => {
    console.error(e);
    await prisma.$disconnect();
    process.exit(1);
  });
