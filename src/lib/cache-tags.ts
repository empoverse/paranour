import { revalidatePath, revalidateTag } from "next/cache";

export const CACHE_TAGS = {
  catalog: "catalog",
  home: "home",
  product: "product",
  services: "services",
} as const;

/** Bust storefront catalog caches after admin writes. */
export function revalidateStorefront(extraPaths: string[] = []) {
  revalidateTag(CACHE_TAGS.catalog);
  revalidateTag(CACHE_TAGS.home);
  revalidateTag(CACHE_TAGS.product);
  revalidatePath("/");
  revalidatePath("/shop");
  for (const path of extraPaths) revalidatePath(path);
}

export function revalidateServices() {
  revalidateTag(CACHE_TAGS.services);
  revalidatePath("/services");
  revalidatePath("/");
}
