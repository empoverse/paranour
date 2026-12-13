"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { saveBrand } from "@/lib/actions/admin";
import { Button } from "@/components/ui/button";
import { ImageInput, type ExistingImage } from "@/components/studio/image-input";

export type BrandFormValue = { id: string; name: string; image: string };

export function BrandForm({
  brand,
  onSuccess,
}: {
  brand?: BrandFormValue;
  onSuccess?: () => void;
}) {
  const [pending, start] = useTransition();
  const router = useRouter();
  const existing: ExistingImage[] = brand ? [{ id: "keep", url: brand.image }] : [];

  return (
    <form
      className="grid gap-3"
      action={(fd) =>
        start(async () => {
          try {
            if (brand) {
              fd.set("id", brand.id);
              if (fd.getAll("keepImageIds").length > 0) fd.set("keepImage", "1");
            }
            await saveBrand(fd);
            toast.success(brand ? "Marque mise à jour" : "Marque ajoutée");
            router.refresh();
            onSuccess?.();
          } catch (e) {
            toast.error(e instanceof Error ? e.message : "Erreur");
          }
        })
      }
    >
      <input
        name="name"
        required
        defaultValue={brand?.name}
        placeholder="Nom de la marque"
        className="h-11 rounded-xl border border-border bg-card px-3"
      />
      <ImageInput
        name="image"
        keepName="keepImageIds"
        label="Logo / image"
        existing={existing}
        required={!brand}
      />
      <Button type="submit" disabled={pending} className="w-full rounded-full">
        {pending ? "Envoi…" : brand ? "Enregistrer" : "Ajouter la marque"}
      </Button>
    </form>
  );
}
