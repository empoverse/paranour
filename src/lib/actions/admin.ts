"use server";

import { revalidatePath } from "next/cache";
import slugify from "slugify";
import bcrypt from "bcryptjs";
import { getPrisma } from "@/lib/prisma";
import { requireAdmin, requirePermission } from "@/lib/session";
import { deleteBlob, uploadPublicImage } from "@/lib/blob";
import { OrderStatus, PaymentMethod, Role } from "@prisma/client";
import { notifyAdmins, notifyLowStock } from "@/lib/notifications";
import { ORDER_STATUS_LABEL, STORE } from "@/lib/constants";
import { isStudioRole, normalizePermissions, ROLE_LABEL } from "@/lib/permissions";
import { revalidateServices, revalidateStorefront } from "@/lib/cache-tags";
import { shippingCost, unitPrice, formatDh } from "@/lib/money";

async function uniqueSlug(base: string) {
  const prisma = getPrisma();
  const root = slugify(base, { lower: true, strict: true });
  let slug = root;
  let i = 1;
  while (await prisma.product.findUnique({ where: { slug } })) {
    slug = `${root}-${i++}`;
  }
  return slug;
}

function normalizeHashtagName(raw: string) {
  const cleaned = raw.trim().replace(/^#+/, "").replace(/\s+/g, " ");
  return slugify(cleaned, { lower: true, strict: true });
}

function readHashtagIds(formData: FormData) {
  return Array.from(new Set(formData.getAll("hashtagIds").map(String).filter(Boolean)));
}

function hashtagSet(ids: string[]) {
  return { set: ids.map((id) => ({ id })) };
}

export async function saveProduct(formData: FormData) {
  await requireAdmin();
  const prisma = getPrisma();
  const id = String(formData.get("id") || "");
  const name = String(formData.get("name") || "").trim();
  const description = String(formData.get("description") || "").trim();
  const price = Number(formData.get("price"));
  const discount = Number(formData.get("discount") || 0);
  const stock = Number(formData.get("stock"));
  const categoryId = String(formData.get("categoryId") || "").trim();
  const brandId = String(formData.get("brandId") || "").trim();
  const sku = String(formData.get("sku") || "") || null;
  const isNew = formData.get("isNew") === "on";
  const isPublished = formData.get("isPublished") === "on";
  const hashtagIds = readHashtagIds(formData);

  if (
    !name ||
    !description ||
    !categoryId ||
    !brandId ||
    Number.isNaN(price) ||
    Number.isNaN(stock)
  ) {
    throw new Error("Champs produit incomplets — catégorie et marque obligatoires");
  }

  const category = await prisma.category.findUnique({
    where: { id: categoryId },
  });
  if (!category) {
    throw new Error("Catégorie introuvable");
  }

  const brand = await prisma.brand.findUnique({ where: { id: brandId } });
  if (!brand) {
    throw new Error("Marque introuvable");
  }

  const files = formData.getAll("images").filter((f): f is File => f instanceof File && f.size > 0);
  const keepImageIds = formData
    .getAll("keepImageIds")
    .map(String)
    .filter((value) => value && !value.startsWith("web-"));
  const importedUrls = formData
    .getAll("imageUrls")
    .map(String)
    .filter((url) => url.startsWith("http"));

  const urls: string[] = [...importedUrls];
  for (const file of files) {
    urls.push(await uploadPublicImage(file, "products"));
  }

  if (id) {
    const current = await prisma.product.findUnique({
      where: { id },
      include: { images: true },
    });
    if (!current) throw new Error("Produit introuvable");

    const removed = current.images.filter((img) => !keepImageIds.includes(img.id));
    if (removed.length) {
      await prisma.productImage.deleteMany({
        where: { id: { in: removed.map((img) => img.id) } },
      });
      await Promise.all(removed.map((img) => deleteBlob(img.url)));
    }

    if (urls.length) {
      await prisma.productImage.createMany({
        data: urls.map((url) => ({ url, productId: id })),
      });
    }

    const nextImages = await prisma.productImage.findMany({
      where: { productId: id },
      orderBy: { id: "asc" },
    });
    if (!nextImages.length) throw new Error("Ajoutez au moins une image");

    await prisma.product.update({
      where: { id },
      data: {
        name,
        description,
        price,
        discount,
        stock,
        categoryId,
        brandId,
        sku,
        isNew,
        isPublished,
        image: nextImages[0].url,
        hashtags: hashtagSet(hashtagIds),
      },
    });

    if (current.isPublished && !isPublished) {
      await notifyAdmins({
        type: "sensitive",
        title: "Produit masqué",
        body: `${name} n’est plus visible en boutique`,
        href: "/admin/products",
        meta: { productId: id },
      });
    }
    if (stock <= STORE.lowStockAt) {
      await notifyLowStock([{ id, name, stock }]);
    }
  } else {
    if (!urls.length) throw new Error("Ajoutez au moins une image");
    const created = await prisma.product.create({
      data: {
        name,
        slug: await uniqueSlug(name),
        description,
        price,
        discount,
        stock,
        categoryId,
        brandId,
        sku,
        isNew,
        isPublished,
        image: urls[0],
        images: { create: urls.map((url) => ({ url })) },
        hashtags: { connect: hashtagIds.map((hid) => ({ id: hid })) },
      },
    });
    if (stock <= STORE.lowStockAt) {
      await notifyLowStock([{ id: created.id, name, stock }]);
    }
  }

  revalidatePath("/admin/products");
  revalidatePath("/admin/hashtags");
  revalidateStorefront();
}

export type DeleteProductResult = {
  id: string;
  name: string;
  mode: "deleted" | "archived";
};

/**
 * Hard-deletes when no order lines reference the product.
 * Otherwise soft-deletes (deletedAt) so it leaves admin/shop lists but
 * OrderProduct history keeps a valid FK.
 */
export async function deleteProduct(id: string): Promise<DeleteProductResult | null> {
  await requireAdmin();
  const prisma = getPrisma();
  const product = await prisma.product.findFirst({
    where: { id, deletedAt: null },
    include: { images: true, _count: { select: { orders: true } } },
  });
  if (!product) return null;

  if (product._count.orders > 0) {
    const stamp = Date.now().toString(36);
    await prisma.product.update({
      where: { id },
      data: {
        deletedAt: new Date(),
        isPublished: false,
        stock: 0,
        // Free unique name/slug so a replacement can be created.
        name: `${product.name} «supprimé-${stamp}»`,
        slug: `${product.slug}-del-${stamp}`,
      },
    });
    await notifyAdmins({
      type: "sensitive",
      title: "Produit retiré",
      body: `${product.name} était lié à des commandes — retiré de la liste (historique conservé)`,
      href: "/admin/products",
      meta: { productId: id, archived: true },
    });
    revalidatePath("/admin/products");
    revalidateStorefront();
    return { id, name: product.name, mode: "archived" };
  }

  await prisma.product.delete({ where: { id } });
  await Promise.all([
    ...product.images.map((img) => deleteBlob(img.url)),
    product.image ? deleteBlob(product.image) : Promise.resolve(),
  ]);
  await notifyAdmins({
    type: "sensitive",
    title: "Produit supprimé",
    body: `${product.name} a été retiré du catalogue`,
    href: "/admin/products",
    meta: { productId: id },
  });
  revalidatePath("/admin/products");
  revalidateStorefront();
  return { id, name: product.name, mode: "deleted" };
}

export async function updateOrderStatus(orderId: string, status: OrderStatus) {
  await requirePermission("orders");
  const previous = await getPrisma().order.findUnique({
    where: { id: orderId },
    include: { shipping: true },
  });
  await getPrisma().order.update({ where: { id: orderId }, data: { status } });
  if (previous && previous.status !== status) {
    await notifyAdmins({
      type: "sensitive",
      title: "Statut commande",
      body: `${previous.shipping.fullName} · ${ORDER_STATUS_LABEL[previous.status] ?? previous.status} → ${ORDER_STATUS_LABEL[status] ?? status}`,
      href: `/admin/orders/${orderId}`,
      meta: { orderId, from: previous.status, to: status },
    });
  }
  revalidatePath("/admin/orders");
  revalidatePath(`/admin/orders/${orderId}`);
}

function parseOrderLines(formData: FormData) {
  const productIds = formData.getAll("lineProductId").map(String);
  const quantities = formData.getAll("lineQuantity").map((v) => Number(v));
  const lines: { productId: string; quantity: number }[] = [];
  for (let i = 0; i < productIds.length; i++) {
    const productId = productIds[i]?.trim();
    const quantity = quantities[i];
    if (!productId) continue;
    if (!Number.isFinite(quantity) || quantity < 1) {
      throw new Error("Quantité invalide");
    }
    lines.push({ productId, quantity: Math.floor(quantity) });
  }
  if (!lines.length) throw new Error("Ajoutez au moins un produit");
  return lines;
}

export async function saveOrder(formData: FormData) {
  await requirePermission("orders");
  const prisma = getPrisma();

  const id = String(formData.get("id") || "");
  const fullName = String(formData.get("fullName") || "").trim();
  const address = String(formData.get("address") || "").trim();
  const telephone = String(formData.get("telephone") || "").trim();
  const city = String(formData.get("city") || "").trim();
  const email = String(formData.get("email") || "").trim().toLowerCase();
  const notes = String(formData.get("notes") || "").trim() || null;
  const statusRaw = String(formData.get("status") || "pending");
  const paymentRaw = String(formData.get("paymentMethod") || "cod");
  const userId = String(formData.get("userId") || "") || null;

  const status = Object.keys(ORDER_STATUS_LABEL).includes(statusRaw)
    ? (statusRaw as OrderStatus)
    : ("pending" as OrderStatus);
  const paymentMethod =
    paymentRaw === "transfer" ? ("transfer" as PaymentMethod) : ("cod" as PaymentMethod);

  if (fullName.length < 3) throw new Error("Nom client incomplet");
  if (!address) throw new Error("Adresse requise");
  if (!/^[+\d\s-]{8,}$/.test(telephone)) throw new Error("Téléphone invalide");
  if (!city) throw new Error("Ville requise");
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error("Email invalide");

  const lines = parseOrderLines(formData);
  const productIds = Array.from(new Set(lines.map((l) => l.productId)));
  const products = await prisma.product.findMany({
    where: { id: { in: productIds }, deletedAt: null },
  });
  if (products.length !== productIds.length) {
    throw new Error("Un produit est introuvable");
  }

  let subtotal = 0;
  const items = lines.map((line) => {
    const product = products.find((p) => p.id === line.productId)!;
    const price = unitPrice(product.price, product.discount);
    subtotal += price * line.quantity;
    return {
      productId: product.id,
      quantity: line.quantity,
      unitPrice: price,
      name: product.name,
    };
  });
  const ship = shippingCost(subtotal);
  const total = subtotal + ship;

  if (userId) {
    const user = await prisma.user.findUnique({ where: { id: userId } });
    if (!user) throw new Error("Client introuvable");
  }

  if (id) {
    const current = await prisma.order.findUnique({
      where: { id },
      include: { shipping: true, products: true },
    });
    if (!current) throw new Error("Commande introuvable");

    await prisma.$transaction(async (tx) => {
      await tx.orderProduct.deleteMany({ where: { orderId: id } });
      await tx.shippingDetail.update({
        where: { id: current.shippingId },
        data: { fullName, address, telephone, city, email, country: "Maroc" },
      });
      await tx.order.update({
        where: { id },
        data: {
          total,
          shippingCost: ship,
          status,
          paymentMethod,
          notes,
          userId,
          products: { create: items },
        },
      });
    });

    await notifyAdmins({
      type: "sensitive",
      title: "Commande mise à jour",
      body: `${fullName} · ${formatDh(total)} · ${ORDER_STATUS_LABEL[status] ?? status}`,
      href: `/admin/orders/${id}`,
      meta: { orderId: id },
    });
  } else {
    const created = await prisma.order.create({
      data: {
        total,
        shippingCost: ship,
        status,
        paymentMethod,
        notes,
        ...(userId ? { user: { connect: { id: userId } } } : {}),
        shipping: {
          create: {
            fullName,
            address,
            telephone,
            city,
            country: "Maroc",
            email,
          },
        },
        products: { create: items },
      },
    });

    await notifyAdmins({
      type: "order",
      title: "Commande créée (Studio)",
      body: `${fullName} · ${city} · ${formatDh(total)}`,
      href: `/admin/orders/${created.id}`,
      meta: { orderId: created.id },
    });
  }

  revalidatePath("/admin");
  revalidatePath("/admin/orders");
  if (id) revalidatePath(`/admin/orders/${id}`);
}

export async function deleteOrder(id: string) {
  await requirePermission("orders");
  const prisma = getPrisma();
  const order = await prisma.order.findUnique({
    where: { id },
    include: { shipping: true },
  });
  if (!order) return;

  await prisma.$transaction(async (tx) => {
    await tx.order.delete({ where: { id } });
    await tx.shippingDetail.delete({ where: { id: order.shippingId } }).catch(() => null);
  });

  await notifyAdmins({
    type: "sensitive",
    title: "Commande supprimée",
    body: `${order.shipping.fullName} · ${formatDh(order.total)}`,
    href: "/admin/orders",
    meta: { orderId: id },
  });

  revalidatePath("/admin");
  revalidatePath("/admin/orders");
}

export async function saveCategory(formData: FormData) {
  await requireAdmin();
  const id = String(formData.get("id") || "");
  const name = String(formData.get("name") || "").trim();
  const parentId = String(formData.get("parentId") || "") || null;
  if (!name) throw new Error("Nom requis");
  const parent = parentId
    ? await getPrisma().category.findUnique({ where: { id: parentId } })
    : null;
  if (id && parentId === id) throw new Error("Une catégorie ne peut pas être son parent");
  const level = parent ? parent.level + 1 : 1;
  const slug = slugify(name, { lower: true, strict: true });
  if (id) {
    await getPrisma().category.update({
      where: { id },
      data: { name, slug, parentId, level },
    });
  } else {
    await getPrisma().category.create({
      data: { name, slug, parentId, level },
    });
  }
  revalidatePath("/admin/categories");
  revalidateStorefront();
}

export async function deleteCategory(id: string) {
  await requireAdmin();
  const kids = await getPrisma().category.count({ where: { parentId: id } });
  if (kids > 0) {
    throw new Error("Supprimez d’abord les sous-rayons");
  }
  const products = await getPrisma().product.count({ where: { categoryId: id } });
  if (products > 0) {
    throw new Error(
      `Impossible : ${products} produit${products > 1 ? "s" : ""} lié${products > 1 ? "s" : ""} à ce rayon`
    );
  }
  await getPrisma().category.delete({ where: { id } });
  revalidatePath("/admin/categories");
  revalidateStorefront();
}

function merchSlug(title: string) {
  return `${slugify(title, { lower: true, strict: true }) || "item"}-${Date.now()}`;
}

async function readMerchForm(formData: FormData, folder: string, requireImage: boolean) {
  const title = String(formData.get("title") || "").trim();
  const description = String(formData.get("description") || "").trim() || null;
  const productId = String(formData.get("productId") || "");
  const hashtagIds = readHashtagIds(formData);
  const file = formData.get("image");
  if (!title || !productId) throw new Error("Champs incomplets");
  const hasFile = file instanceof File && file.size > 0;
  if (requireImage && !hasFile) throw new Error("Ajoutez une image");
  const image = hasFile ? await uploadPublicImage(file as File, folder) : null;
  return { title, description, productId, image, slug: merchSlug(title), hashtagIds };
}

function revalidateMerch(path: string) {
  revalidatePath(path);
  revalidatePath("/admin/content");
  revalidateStorefront();
}

export async function saveBrand(formData: FormData) {
  await requireAdmin();
  const id = String(formData.get("id") || "");
  const name = String(formData.get("name") || "").trim();
  const file = formData.get("image");
  const keepImage = formData.get("keepImage") === "1";
  if (!name) throw new Error("Nom requis");
  const hasFile = file instanceof File && file.size > 0;

  if (id) {
    const current = await getPrisma().brand.findUnique({ where: { id } });
    if (!current) throw new Error("Marque introuvable");
    let image = current.image;
    if (hasFile) {
      image = await uploadPublicImage(file as File, "brands");
      if (current.image) await deleteBlob(current.image);
    } else if (!keepImage) {
      throw new Error("Ajoutez une image");
    }
    await getPrisma().brand.update({ where: { id }, data: { name, image } });
  } else {
    if (!hasFile) throw new Error("Marque incomplète");
    const image = await uploadPublicImage(file as File, "brands");
    await getPrisma().brand.create({ data: { name, image } });
  }
  revalidateMerch("/admin/brands");
  revalidatePath("/admin/products");
}

export async function deleteBrand(id: string) {
  await requireAdmin();
  const brand = await getPrisma().brand.findUnique({ where: { id } });
  if (!brand) return;
  const products = await getPrisma().product.count({ where: { brandId: id } });
  if (products > 0) {
    throw new Error(
      `Impossible : ${products} produit${products > 1 ? "s" : ""} lié${products > 1 ? "s" : ""} à cette marque`
    );
  }
  await getPrisma().brand.delete({ where: { id } });
  if (brand.image) await deleteBlob(brand.image);
  revalidateMerch("/admin/brands");
}

export async function saveService(formData: FormData) {
  await requireAdmin();
  const id = String(formData.get("id") || "");
  const title = String(formData.get("title") || "").trim();
  const details = String(formData.get("details") || "").trim();
  const price = Number(formData.get("price"));
  const files = formData.getAll("images").filter((f): f is File => f instanceof File && f.size > 0);
  const keepImageIds = formData.getAll("keepImageIds").map(String).filter(Boolean);
  if (!title || Number.isNaN(price)) throw new Error("Service incomplet");

  const urls: string[] = [];
  for (const file of files) urls.push(await uploadPublicImage(file, "services"));

  if (id) {
    const current = await getPrisma().service.findUnique({
      where: { id },
      include: { images: true },
    });
    if (!current) throw new Error("Service introuvable");
    const removed = current.images.filter((img) => !keepImageIds.includes(img.id));
    if (removed.length) {
      await getPrisma().serviceImage.deleteMany({ where: { id: { in: removed.map((i) => i.id) } } });
      await Promise.all(removed.map((img) => deleteBlob(img.url)));
    }
    if (urls.length) {
      await getPrisma().serviceImage.createMany({
        data: urls.map((url) => ({ url, serviceId: id })),
      });
    }
    await getPrisma().service.update({
      where: { id },
      data: { title, details, price },
    });
  } else {
    await getPrisma().service.create({
      data: {
        title,
        details,
        price,
        images: { create: urls.map((url) => ({ url })) },
      },
    });
  }
  revalidatePath("/admin/services");
  revalidateServices();
}

export async function deleteService(id: string) {
  await requireAdmin();
  const service = await getPrisma().service.findUnique({
    where: { id },
    include: { images: true, reservations: true },
  });
  if (!service) return;
  if (service.reservations.length) throw new Error("Des réservations existent encore");
  await getPrisma().service.delete({ where: { id } });
  await Promise.all(service.images.map((img) => deleteBlob(img.url)));
  revalidatePath("/admin/services");
  revalidateServices();
}

export async function saveBanner(formData: FormData) {
  await requireAdmin();
  const id = String(formData.get("id") || "");
  const data = await readMerchForm(formData, "banners", !id);
  if (id) {
    const current = await getPrisma().banner.findUnique({ where: { id } });
    if (!current) throw new Error("Bannière introuvable");
    const image = data.image ?? current.image;
    if (data.image && current.image) await deleteBlob(current.image);
    await getPrisma().banner.update({
      where: { id },
      data: {
        title: data.title,
        description: data.description,
        productId: data.productId,
        image,
      },
    });
  } else {
    await getPrisma().banner.create({
      data: {
        title: data.title,
        description: data.description,
        productId: data.productId,
        image: data.image!,
        slug: data.slug,
      },
    });
  }
  revalidateMerch("/admin/banners");
}

export async function deleteBanner(id: string) {
  await requireAdmin();
  const item = await getPrisma().banner.findUnique({ where: { id } });
  if (!item) return;
  await getPrisma().banner.delete({ where: { id } });
  if (item.image) await deleteBlob(item.image);
  revalidateMerch("/admin/banners");
}

export async function savePromotion(formData: FormData) {
  await requireAdmin();
  const id = String(formData.get("id") || "");
  const data = await readMerchForm(formData, "promotions", !id);
  if (id) {
    const current = await getPrisma().promotion.findUnique({ where: { id } });
    if (!current) throw new Error("Promotion introuvable");
    const image = data.image ?? current.image;
    if (data.image && current.image) await deleteBlob(current.image);
    await getPrisma().promotion.update({
      where: { id },
      data: {
        title: data.title,
        description: data.description,
        productId: data.productId,
        image,
        hashtags: hashtagSet(data.hashtagIds),
      },
    });
  } else {
    await getPrisma().promotion.create({
      data: {
        title: data.title,
        description: data.description,
        productId: data.productId,
        image: data.image!,
        slug: data.slug,
        hashtags: { connect: data.hashtagIds.map((hid) => ({ id: hid })) },
      },
    });
  }
  revalidateMerch("/admin/promotions");
  revalidatePath("/admin/hashtags");
}

export async function deletePromotion(id: string) {
  await requireAdmin();
  const item = await getPrisma().promotion.findUnique({ where: { id } });
  if (!item) return;
  await getPrisma().promotion.delete({ where: { id } });
  if (item.image) await deleteBlob(item.image);
  revalidateMerch("/admin/promotions");
}

export async function savePublication(formData: FormData) {
  await requireAdmin();
  const id = String(formData.get("id") || "");
  const data = await readMerchForm(formData, "publications", !id);
  if (id) {
    const current = await getPrisma().publication.findUnique({ where: { id } });
    if (!current) throw new Error("Publication introuvable");
    const image = data.image ?? current.image;
    if (data.image && current.image) await deleteBlob(current.image);
    await getPrisma().publication.update({
      where: { id },
      data: {
        title: data.title,
        description: data.description,
        productId: data.productId,
        image,
        hashtags: hashtagSet(data.hashtagIds),
      },
    });
  } else {
    await getPrisma().publication.create({
      data: {
        title: data.title,
        description: data.description,
        productId: data.productId,
        image: data.image!,
        slug: data.slug,
        hashtags: { connect: data.hashtagIds.map((hid) => ({ id: hid })) },
      },
    });
  }
  revalidateMerch("/admin/publications");
  revalidatePath("/admin/hashtags");
}

export async function saveHashtag(formData: FormData) {
  await requireAdmin();
  const id = String(formData.get("id") || "");
  const name = normalizeHashtagName(String(formData.get("name") || ""));
  const description = String(formData.get("description") || "").trim() || null;
  if (!name) throw new Error("Nom de hashtag requis");

  const prisma = getPrisma();
  if (id) {
    const current = await prisma.hashtag.findUnique({ where: { id } });
    if (!current) throw new Error("Hashtag introuvable");
    const clash = await prisma.hashtag.findFirst({
      where: { name, NOT: { id } },
    });
    if (clash) throw new Error("Ce hashtag existe déjà");
    await prisma.hashtag.update({ where: { id }, data: { name, description } });
  } else {
    const clash = await prisma.hashtag.findUnique({ where: { name } });
    if (clash) throw new Error("Ce hashtag existe déjà");
    await prisma.hashtag.create({ data: { name, description } });
  }

  revalidatePath("/admin/hashtags");
  revalidatePath("/admin/products");
  revalidatePath("/admin/promotions");
  revalidatePath("/admin/publications");
  revalidatePath("/admin/content");
}

export async function deleteHashtag(id: string) {
  await requireAdmin();
  await getPrisma().hashtag.delete({ where: { id } });
  revalidatePath("/admin/hashtags");
  revalidatePath("/admin/products");
  revalidatePath("/admin/promotions");
  revalidatePath("/admin/publications");
  revalidatePath("/admin/content");
}

export async function deletePublication(id: string) {
  await requireAdmin();
  const item = await getPrisma().publication.findUnique({ where: { id } });
  if (!item) return;
  await getPrisma().publication.delete({ where: { id } });
  if (item.image) await deleteBlob(item.image);
  revalidateMerch("/admin/publications");
}

export async function validateReservation(id: string, validated: boolean) {
  await requireAdmin();
  await getPrisma().reservation.update({ where: { id }, data: { validated } });
  revalidatePath("/admin/services");
}

export async function createReservation(formData: FormData) {
  const serviceId = String(formData.get("serviceId") || "");
  const fullName = String(formData.get("fullName") || "").trim();
  const phone = String(formData.get("phone") || "").trim();
  if (!serviceId || fullName.length < 3 || phone.length < 8) {
    throw new Error("Réservation incomplète");
  }
  await getPrisma().reservation.create({ data: { serviceId, fullName, phone } });
  revalidatePath("/admin/services");
}

export async function saveUser(formData: FormData) {
  const session = await requirePermission("users");
  const prisma = getPrisma();

  const id = String(formData.get("id") || "");
  const email = String(formData.get("email") || "")
    .toLowerCase()
    .trim();
  const name = String(formData.get("name") || "").trim() || null;
  const roleRaw = String(formData.get("role") || "user");
  const role: Role =
    roleRaw === "admin" || roleRaw === "commercial" || roleRaw === "user"
      ? roleRaw
      : "user";
  const active = formData.get("active") === "on";
  const password = String(formData.get("password") || "");
  let permissions = normalizePermissions(
    formData.getAll("permissions").map(String).filter(Boolean)
  );

  if (!email || !email.includes("@")) throw new Error("Email invalide");
  if (isStudioRole(role) && permissions.length === 0) {
    permissions = role === "commercial" ? ["orders", "products"] : ["all"];
  }
  if (role === "user") {
    permissions = [];
  }

  const existingEmail = await prisma.user.findUnique({ where: { email } });
  if (existingEmail && existingEmail.id !== id) {
    throw new Error("Cet email est déjà utilisé");
  }

  if (id) {
    const current = await prisma.user.findUnique({ where: { id } });
    if (!current) throw new Error("Utilisateur introuvable");

    if (current.id === session.user.id) {
      if (!isStudioRole(role)) {
        throw new Error("Vous ne pouvez pas retirer votre accès Studio");
      }
      if (!active) throw new Error("Vous ne pouvez pas désactiver votre propre compte");
    }

    if (current.role === "admin" && (role !== "admin" || !active)) {
      const adminCount = await prisma.user.count({
        where: { role: "admin", active: true, NOT: { id } },
      });
      if (adminCount === 0) {
        throw new Error("Il doit rester au moins un admin actif");
      }
    }

    const data: {
      email: string;
      name: string | null;
      role: Role;
      active: boolean;
      permissions: string[];
      password?: string;
    } = {
      email,
      name,
      role,
      active,
      permissions: isStudioRole(role) ? permissions : [],
    };

    if (password) {
      if (password.length < 8) throw new Error("Mot de passe : 8 caractères minimum");
      data.password = await bcrypt.hash(password, 10);
    }

    await prisma.user.update({ where: { id }, data });

    await notifyAdmins({
      type: "sensitive",
      title: "Compte mis à jour",
      body: `${email} · ${ROLE_LABEL[role] ?? role}${active ? "" : " · désactivé"}`,
      href: "/admin/users",
      meta: { userId: id },
    });
  } else {
    if (password.length < 8) throw new Error("Mot de passe : 8 caractères minimum");
    const created = await prisma.user.create({
      data: {
        email,
        name,
        role,
        active,
        permissions: isStudioRole(role) ? permissions : [],
        password: await bcrypt.hash(password, 10),
      },
    });

    await notifyAdmins({
      type: "sensitive",
      title: "Nouvel utilisateur",
      body: `${email} · ${ROLE_LABEL[role] ?? role}`,
      href: "/admin/users",
      meta: { userId: created.id },
    });
  }

  revalidatePath("/admin/users");
}

export async function deleteUser(id: string) {
  const session = await requirePermission("users");
  if (session.user.id === id) {
    throw new Error("Vous ne pouvez pas supprimer votre propre compte");
  }

  const prisma = getPrisma();
  const user = await prisma.user.findUnique({
    where: { id },
    include: { _count: { select: { orders: true } } },
  });
  if (!user) return;

  if (user.role === "admin") {
    const adminCount = await prisma.user.count({
      where: { role: "admin", active: true, NOT: { id } },
    });
    if (adminCount === 0) {
      throw new Error("Il doit rester au moins un admin actif");
    }
  }

  if (user._count.orders > 0) {
    await prisma.user.update({
      where: { id },
      data: { active: false, role: "user", permissions: [] },
    });
    await notifyAdmins({
      type: "sensitive",
      title: "Compte désactivé",
      body: `${user.email} a des commandes — désactivé au lieu d’être supprimé`,
      href: "/admin/users",
      meta: { userId: id },
    });
  } else {
    await prisma.user.delete({ where: { id } });
    await notifyAdmins({
      type: "sensitive",
      title: "Compte supprimé",
      body: `${user.email} a été retiré`,
      href: "/admin/users",
      meta: { userId: id },
    });
  }

  revalidatePath("/admin/users");
}
