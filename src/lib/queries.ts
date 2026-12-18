import { unstable_cache } from "next/cache";
import { cache } from "react";
import { getPrisma } from "@/lib/prisma";
import { CACHE_TAGS } from "@/lib/cache-tags";
import { categorySubtreeIds } from "@/lib/categories";

const productCardInclude = {
  images: { select: { id: true, url: true }, take: 1, orderBy: { id: "asc" as const } },
  category: { select: { id: true, name: true, slug: true } },
} as const;

const productDetailInclude = {
  images: { select: { id: true, url: true }, orderBy: { id: "asc" as const } },
  category: { select: { id: true, name: true, slug: true } },
  brand: { select: { id: true, name: true } },
} as const;

export const getPublishedProducts = cache(async () => {
  return unstable_cache(
    async () =>
      getPrisma().product.findMany({
        where: { isPublished: true, deletedAt: null },
        include: productCardInclude,
        orderBy: { createdAt: "desc" },
        take: 120,
      }),
    ["published-products"],
    { revalidate: 120, tags: [CACHE_TAGS.catalog] }
  )();
});

export const getProductBySlug = cache(async (slug: string) => {
  return unstable_cache(
    async () =>
      getPrisma().product.findFirst({
        where: { slug, deletedAt: null },
        include: productDetailInclude,
      }),
    ["product", slug],
    { revalidate: 120, tags: [CACHE_TAGS.catalog, CACHE_TAGS.product, `product:${slug}`] }
  )();
});

export const getCategories = cache(async () => {
  return unstable_cache(
    async () =>
      getPrisma().category.findMany({
        orderBy: [{ level: "asc" }, { name: "asc" }],
        include: { children: { select: { id: true } } },
      }),
    ["categories"],
    { revalidate: 300, tags: [CACHE_TAGS.catalog] }
  )();
});

export const getHomeData = cache(async () => {
  return unstable_cache(
    async () => {
      const prisma = getPrisma();
      const [newest, discounted, categories, banners, services] = await Promise.all([
        prisma.product.findMany({
          where: { isPublished: true, deletedAt: null },
          include: productCardInclude,
          orderBy: { createdAt: "desc" },
          take: 8,
        }),
        prisma.product.findMany({
          where: { isPublished: true, deletedAt: null, discount: { gt: 0 } },
          include: productCardInclude,
          orderBy: { discount: "desc" },
          take: 8,
        }),
        prisma.category.findMany({
          where: { parentId: null },
          select: { id: true, name: true, slug: true },
          orderBy: { name: "asc" },
        }),
        prisma.banner.findMany({
          select: { id: true, title: true, image: true },
          orderBy: { createdAt: "desc" },
          take: 4,
        }),
        prisma.service.findMany({
          select: {
            id: true,
            title: true,
            price: true,
            images: { select: { url: true }, take: 1 },
          },
          orderBy: { createdAt: "desc" },
          take: 3,
        }),
      ]);

      return { newest, discounted, categories, banners, services };
    },
    ["home-data"],
    { revalidate: 120, tags: [CACHE_TAGS.home, CACHE_TAGS.catalog, CACHE_TAGS.services] }
  )();
});

export async function searchProducts(q: string, category?: string) {
  const query = q.trim();
  const cat = category?.trim() || "";

  return unstable_cache(
    async () => {
      const prisma = getPrisma();
      let categoryIds: string[] | null = null;
      if (cat) {
        const categories = await prisma.category.findMany({
          select: { id: true, slug: true, name: true, parentId: true },
        });
        const matched = categories.find(
          (c) => c.slug === cat || c.name.toLowerCase() === cat.toLowerCase()
        );
        if (matched) {
          categoryIds = categorySubtreeIds(categories, matched.id);
        } else {
          categoryIds = [];
        }
      }

      return prisma.product.findMany({
        where: {
          isPublished: true,
          deletedAt: null,
          AND: [
            query
              ? {
                  OR: [
                    { name: { contains: query, mode: "insensitive" } },
                    { description: { contains: query, mode: "insensitive" } },
                  ],
                }
              : {},
            categoryIds
              ? { categoryId: { in: categoryIds } }
              : {},
          ],
        },
        include: productCardInclude,
        orderBy: { createdAt: "desc" },
        take: 48,
      });
    },
    ["search", query.toLowerCase(), cat.toLowerCase()],
    { revalidate: 60, tags: [CACHE_TAGS.catalog] }
  )();
}

export const getServices = cache(async () => {
  return unstable_cache(
    async () =>
      getPrisma().service.findMany({
        include: { images: { select: { id: true, url: true }, take: 2 } },
        orderBy: { createdAt: "desc" },
      }),
    ["services"],
    { revalidate: 180, tags: [CACHE_TAGS.services] }
  )();
});

export async function getAdminStats() {
  const prisma = getPrisma();
  const [products, orders, pending, reservations] = await Promise.all([
    prisma.product.count({ where: { deletedAt: null } }),
    prisma.order.count(),
    prisma.order.count({ where: { status: "pending" } }),
    prisma.reservation.count({ where: { validated: false } }),
  ]);
  return { products, orders, pending, reservations };
}
