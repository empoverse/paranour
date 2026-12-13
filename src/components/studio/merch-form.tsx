"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { ImageInput, type ExistingImage } from "@/components/studio/image-input";
import { HashtagPicker, type HashtagOption } from "@/components/studio/hashtag-picker";

type ProductOption = { id: string; name: string };

export type MerchItem = {
  id: string;
  title: string;
  description: string | null;
  productId: string;
  image: string;
  hashtags?: HashtagOption[];
};

export function MerchForm({
  action,
  products,
  hashtags = [],
  enableHashtags = false,
  item,
  submitLabel = "Publier",
  successMessage = "Enregistré",
  onSuccess,
}: {
  action: (formData: FormData) => Promise<void>;
  products: ProductOption[];
  hashtags?: HashtagOption[];
  enableHashtags?: boolean;
  item?: MerchItem;
  submitLabel?: string;
  successMessage?: string;
  onSuccess?: () => void;
}) {
  const [pending, start] = useTransition();
  const router = useRouter();
  const existing: ExistingImage[] = item ? [{ id: "keep", url: item.image }] : [];

  return (
    <form
      className="grid gap-3"
      action={(fd) =>
        start(async () => {
          try {
            if (item) {
              fd.set("id", item.id);
              if (fd.getAll("keepImageIds").length === 0 && !(fd.get("image") instanceof File && (fd.get("image") as File).size > 0)) {
                throw new Error("Ajoutez une image");
              }
            }
            await action(fd);
            toast.success(successMessage);
            router.refresh();
            onSuccess?.();
          } catch (e) {
            toast.error(e instanceof Error ? e.message : "Erreur");
          }
        })
      }
    >
      <input
        name="title"
        required
        defaultValue={item?.title}
        placeholder="Titre"
        className="h-11 rounded-xl border border-border bg-card px-3"
      />
      <textarea
        name="description"
        rows={3}
        defaultValue={item?.description ?? ""}
        placeholder="Description (optionnel)"
        className="rounded-xl border border-border bg-card px-3 py-2 text-sm"
      />
      <select
        name="productId"
        required
        defaultValue={item?.productId ?? ""}
        className="h-11 rounded-xl border border-border bg-card px-3"
      >
        <option value="">Lier un produit</option>
        {products.map((p) => (
          <option key={p.id} value={p.id}>
            {p.name}
          </option>
        ))}
      </select>
      {enableHashtags && (
        <HashtagPicker
          hashtags={hashtags}
          selectedIds={item?.hashtags?.map((h) => h.id) ?? []}
        />
      )}
      <ImageInput
        name="image"
        keepName="keepImageIds"
        label="Image"
        existing={existing}
        required={!item}
        maxFiles={1}
      />
      <Button type="submit" disabled={pending} className="w-full rounded-full">
        {pending ? "Envoi…" : submitLabel}
      </Button>
    </form>
  );
}
