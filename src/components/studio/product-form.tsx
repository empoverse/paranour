"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { ImageIcon, Sparkles, SlidersHorizontal } from "lucide-react";
import { toast } from "sonner";
import { saveProduct } from "@/lib/actions/admin";
import { Button } from "@/components/ui/button";
import { ImageInput, type ExistingImage } from "@/components/studio/image-input";
import { HashtagPicker, type HashtagOption } from "@/components/studio/hashtag-picker";
import { cn } from "@/lib/utils";

type Category = { id: string; name: string; parentId: string | null; children: { id: string }[] };
type Brand = { id: string; name: string };
export type ProductFormValue = {
  id: string;
  name: string;
  description: string;
  price: number;
  discount: number | null;
  stock: number;
  sku: string | null;
  categoryId: string;
  brandId: string | null;
  isNew: boolean;
  isPublished: boolean;
  images?: ExistingImage[];
  hashtags?: HashtagOption[];
};

type Tab = "details" | "images";

export function ProductForm({
  product,
  categories,
  brands,
  hashtags,
  onSuccess,
}: {
  product?: ProductFormValue;
  categories: Category[];
  brands: Brand[];
  hashtags: HashtagOption[];
  onSuccess?: () => void;
}) {
  const leaves = categories.filter((c) => c.children.length === 0);
  const [pending, start] = useTransition();
  const [aiPending, setAiPending] = useState(false);
  const [tab, setTab] = useState<Tab>("details");
  const router = useRouter();
  const existing = product?.images ?? [];

  const [name, setName] = useState(product?.name ?? "");
  const [description, setDescription] = useState(product?.description ?? "");
  const [sku, setSku] = useState(product?.sku ?? "");
  const [categoryId, setCategoryId] = useState(product?.categoryId ?? "");
  const [brandId, setBrandId] = useState(product?.brandId ?? "");
  const [isNew, setIsNew] = useState(product?.isNew ?? false);
  const [isPublished, setIsPublished] = useState(product?.isPublished ?? true);

  async function fillWithAi() {
    if (name.trim().length < 2) {
      toast.error("Saisissez d’abord le nom du produit");
      return;
    }
    setAiPending(true);
    try {
      const res = await fetch("/api/admin/ai/product", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: name.trim() }),
      });
      const data = (await res.json()) as {
        error?: string;
        description?: string;
        sku?: string | null;
        categoryId?: string | null;
        brandId?: string | null;
        brandName?: string | null;
        isNew?: boolean;
        isPublished?: boolean;
      };
      if (!res.ok) throw new Error(data.error || "IA indisponible");

      if (data.description) setDescription(data.description);
      if (typeof data.sku === "string") setSku(data.sku);
      else if (data.sku === null) setSku("");
      if (data.categoryId) setCategoryId(data.categoryId);
      if (data.brandId) setBrandId(data.brandId);
      else if (data.brandId === null) setBrandId("");
      if (typeof data.isNew === "boolean") setIsNew(data.isNew);
      if (typeof data.isPublished === "boolean") setIsPublished(data.isPublished);

      const bits = ["description"];
      if (data.categoryId) bits.push("catégorie");
      if (data.brandId) bits.push("marque");
      else if (data.brandName) bits.push(`marque détectée: ${data.brandName}`);
      toast.success(`Complété: ${bits.join(", ")} (prix & stock à vous)`);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Erreur IA");
    } finally {
      setAiPending(false);
    }
  }

  return (
    <form
      className="grid gap-4"
      action={(fd) =>
        start(async () => {
          try {
            if (product) fd.set("id", product.id);
            await saveProduct(fd);
            toast.success(product ? "Produit mis à jour" : "Produit créé");
            router.refresh();
            onSuccess?.();
          } catch (e) {
            toast.error(e instanceof Error ? e.message : "Erreur");
          }
        })
      }
    >
      <div className="grid grid-cols-2 gap-1 rounded-full border border-border bg-secondary/40 p-1">
        <button
          type="button"
          onClick={() => setTab("details")}
          className={cn(
            "inline-flex items-center justify-center gap-2 rounded-full px-3 py-2 text-sm transition-colors",
            tab === "details" ? "bg-background text-foreground shadow-sm" : "text-muted-foreground"
          )}
        >
          <SlidersHorizontal className="h-4 w-4" />
          Détails
        </button>
        <button
          type="button"
          onClick={() => setTab("images")}
          className={cn(
            "inline-flex items-center justify-center gap-2 rounded-full px-3 py-2 text-sm transition-colors",
            tab === "images" ? "bg-background text-foreground shadow-sm" : "text-muted-foreground"
          )}
        >
          <ImageIcon className="h-4 w-4" />
          Images
        </button>
      </div>

      <div className="grid gap-2">
        <div className="flex items-center gap-2">
          <input
            name="name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            required
            placeholder="Nom"
            className="h-11 min-w-0 flex-1 rounded-xl border border-border bg-card px-3"
          />
          {tab === "details" && (
            <Button
              type="button"
              variant="outline"
              disabled={aiPending || pending}
              onClick={() => void fillWithAi()}
              className="h-11 shrink-0 rounded-full px-3"
            >
              <Sparkles className="h-4 w-4" />
              {aiPending ? "IA…" : "Compléter"}
            </Button>
          )}
        </div>
        <p className="text-[11px] text-muted-foreground">
          {tab === "details"
            ? "L’IA remplit description, SKU, catégorie et marque — jamais le prix ni le stock."
            : "Recherche web exacte sur le nom (sans volume type 400ml)."}
        </p>
      </div>

      <div className={cn("grid gap-4", tab !== "details" && "hidden")}>
        <textarea
          name="description"
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          required
          rows={5}
          placeholder="Description"
          className="rounded-xl border border-border bg-card px-3 py-2"
        />
        <div className="grid grid-cols-2 gap-3">
          <input
            name="price"
            type="number"
            step="0.01"
            defaultValue={product?.price}
            required
            placeholder="Prix"
            className="h-11 rounded-xl border border-border bg-card px-3"
          />
          <input
            name="discount"
            type="number"
            step="0.01"
            defaultValue={product?.discount ?? 0}
            placeholder="Remise"
            className="h-11 rounded-xl border border-border bg-card px-3"
          />
          <input
            name="stock"
            type="number"
            defaultValue={product?.stock}
            required
            placeholder="Stock"
            className="h-11 rounded-xl border border-border bg-card px-3"
          />
          <input
            name="sku"
            value={sku}
            onChange={(e) => setSku(e.target.value)}
            placeholder="SKU"
            className="h-11 rounded-xl border border-border bg-card px-3"
          />
        </div>
        <select
          name="categoryId"
          value={categoryId}
          onChange={(e) => setCategoryId(e.target.value)}
          required
          className="h-11 rounded-xl border border-border bg-card px-3"
        >
          <option value="">Catégorie</option>
          {leaves.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
        <select
          name="brandId"
          value={brandId}
          onChange={(e) => setBrandId(e.target.value)}
          className="h-11 rounded-xl border border-border bg-card px-3"
        >
          <option value="">Marque (optionnel)</option>
          {brands.map((b) => (
            <option key={b.id} value={b.id}>
              {b.name}
            </option>
          ))}
        </select>

        <HashtagPicker
          hashtags={hashtags}
          selectedIds={product?.hashtags?.map((h) => h.id) ?? []}
        />

        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            name="isNew"
            checked={isNew}
            onChange={(e) => setIsNew(e.target.checked)}
          />{" "}
          Nouveau
        </label>
        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            name="isPublished"
            checked={isPublished}
            onChange={(e) => setIsPublished(e.target.checked)}
          />{" "}
          Publié
        </label>
      </div>

      <div className={cn(tab !== "images" && "hidden")}>
        <ImageInput
          name="images"
          keepName="keepImageIds"
          label="Photos produit"
          multiple
          maxFiles={8}
          existing={existing}
          required
          searchQuery={name}
          removeWhiteBg
        />
      </div>

      <div className="flex gap-2">
        {tab === "details" ? (
          <Button
            type="button"
            variant="outline"
            className="flex-1 rounded-full"
            onClick={() => setTab("images")}
          >
            Continuer → Images
          </Button>
        ) : (
          <Button
            type="button"
            variant="outline"
            className="rounded-full"
            onClick={() => setTab("details")}
          >
            ← Détails
          </Button>
        )}
        <Button disabled={pending || aiPending} className="flex-1 rounded-full">
          {pending ? "Enregistrement…" : "Enregistrer"}
        </Button>
      </div>
    </form>
  );
}
