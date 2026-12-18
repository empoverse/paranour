"use client";

import { useEffect, useId, useRef, useState } from "react";
import Image from "next/image";
import { ImagePlus, X, Loader2, Globe, Eye, ExternalLink } from "lucide-react";
import { toast } from "sonner";
import { optimizeImageFiles } from "@/lib/image-optimize";
import { googleImagesSearchUrl } from "@/lib/web-images";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export type ExistingImage = { id: string; url: string };

type Pending = { key: string; file: File; preview: string };

type WebCandidate = {
  imageUrl: string;
  sourceUrl: string | null;
  title: string | null;
  domain: string | null;
  provider: "gemini" | "openverse" | "wikimedia" | "duckduckgo" | "bing";
  score?: number;
};

type ImageReport = {
  cleanedQuery: string;
  searchQuery: string;
  totalRaw: number;
  totalKept: number;
  totalFiltered: number;
  byProvider: Record<string, number>;
  avgScore: number | null;
  quality: "high" | "medium" | "low" | "empty";
  warnings: string[];
};

const PROVIDER_LABEL: Record<string, string> = {
  bing: "Bing",
  duckduckgo: "DDG",
  gemini: "Gemini",
  openverse: "Openverse",
  wikimedia: "Wiki",
};

const QUALITY_LABEL: Record<ImageReport["quality"], string> = {
  high: "Bonne pertinence",
  medium: "Pertinence moyenne",
  low: "Faible pertinence",
  empty: "Aucun résultat",
};

const ACCEPT = "image/jpeg,image/png,image/webp,image/avif,image/gif";
const MAX_BYTES = 8 * 1024 * 1024;

export function ImageInput({
  name = "images",
  keepName = "keepImageIds",
  label = "Images",
  multiple = false,
  existing = [],
  required,
  maxFiles = 8,
  className,
  searchQuery,
  removeWhiteBg = false,
}: {
  name?: string;
  keepName?: string;
  label?: string;
  multiple?: boolean;
  existing?: ExistingImage[];
  required?: boolean;
  maxFiles?: number;
  className?: string;
  searchQuery?: string;
  removeWhiteBg?: boolean;
}) {
  const pickerId = useId();
  const pickerRef = useRef<HTMLInputElement>(null);
  const submitRef = useRef<HTMLInputElement>(null);
  const [kept, setKept] = useState(existing);
  const [pending, setPending] = useState<Pending[]>([]);
  const [busy, setBusy] = useState(false);
  const [webBusy, setWebBusy] = useState(false);
  const [importing, setImporting] = useState<string | null>(null);
  const [webOpen, setWebOpen] = useState(false);
  const [googleFallback, setGoogleFallback] = useState(false);
  const [candidates, setCandidates] = useState<WebCandidate[]>([]);
  const [brokenUrls, setBrokenUrls] = useState<Set<string>>(() => new Set());
  const [report, setReport] = useState<ImageReport | null>(null);
  const [preview, setPreview] = useState<WebCandidate | null>(null);
  const [cutout, setCutout] = useState(removeWhiteBg);

  useEffect(() => {
    setCutout(removeWhiteBg);
  }, [removeWhiteBg]);


  useEffect(() => {
    setKept(existing);
  }, [existing]);

  useEffect(() => {
    return () => pending.forEach((p) => URL.revokeObjectURL(p.preview));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!submitRef.current) return;
    const dt = new DataTransfer();
    pending.forEach((p) => dt.items.add(p.file));
    submitRef.current.files = dt.files;
  }, [pending]);

  const total = kept.length + pending.length;
  const slotsLeft = Math.max(0, (multiple ? maxFiles : 1) - total);
  const needsImage = Boolean(required && total === 0);

  async function onPick(list: FileList | null) {
    if (!list?.length) return;
    const picked = Array.from(list).filter((f) => f.type.startsWith("image/"));
    if (!picked.length) {
      toast.error("Choisissez une image valide");
      return;
    }
    if (picked.some((f) => f.size > MAX_BYTES)) {
      toast.error("Image trop lourde (max 8 Mo)");
      return;
    }

    const room = multiple ? slotsLeft : Math.max(0, 1 - total);
    if (room <= 0) {
      toast.error(multiple ? `Maximum ${maxFiles} images` : "Une seule image");
      return;
    }

    setBusy(true);
    try {
      const optimized = await optimizeImageFiles(picked.slice(0, room), {
        removeWhiteBg: cutout,
      });
      if (!multiple) {
        setPending((prev) => {
          prev.forEach((p) => URL.revokeObjectURL(p.preview));
          return optimized.map((file) => ({
            key: crypto.randomUUID(),
            file,
            preview: URL.createObjectURL(file),
          }));
        });
        setKept([]);
      } else {
        setPending((prev) => [
          ...prev,
          ...optimized.map((file) => ({
            key: crypto.randomUUID(),
            file,
            preview: URL.createObjectURL(file),
          })),
        ]);
      }
      toast.success(optimized.length > 1 ? `${optimized.length} images prêtes` : "Image prête");
    } catch {
      toast.error("Impossible d’optimiser l’image");
    } finally {
      setBusy(false);
      if (pickerRef.current) pickerRef.current.value = "";
    }
  }

  function removePending(key: string) {
    setPending((prev) => {
      const target = prev.find((p) => p.key === key);
      if (target) URL.revokeObjectURL(target.preview);
      return prev.filter((p) => p.key !== key);
    });
  }

  async function searchWeb() {
    const q = (searchQuery || "").trim();
    if (q.length < 2) {
      toast.error("Saisissez d’abord le nom du produit");
      return;
    }
    setWebBusy(true);
    setGoogleFallback(false);
    setCandidates([]);
    setBrokenUrls(new Set());
    setReport(null);
    setWebOpen(false);
    try {
      const res = await fetch("/api/admin/ai/product-images", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: q }),
      });
      const data = (await res.json()) as {
        images?: WebCandidate[];
        error?: string;
        warnings?: string[];
        report?: ImageReport;
      };
      if (!res.ok) throw new Error(data.error || "Recherche impossible");
      const images = data.images || [];
      if (data.report) setReport(data.report);
      if (images.length) {
        setCandidates(images);
        setWebOpen(true);
        const quality = data.report?.quality;
        if (quality === "high") {
          toast.success(`${images.length} image${images.length > 1 ? "s" : ""} pertinente${images.length > 1 ? "s" : ""}`);
        } else if (quality === "low" || data.warnings?.length) {
          toast.message(
            data.warnings?.[0] ||
              `${images.length} résultat${images.length > 1 ? "s" : ""} — vérifiez la pertinence`
          );
        } else {
          toast.success(`${images.length} image${images.length > 1 ? "s" : ""} trouvée${images.length > 1 ? "s" : ""}`);
        }
      } else {
        setGoogleFallback(true);
        toast.error("Aucune image trouvée — essayez Google Images");
      }
    } catch {
      setGoogleFallback(true);
      toast.error("Recherche web indisponible");
    } finally {
      setWebBusy(false);
    }
  }

  async function importCandidate(item: WebCandidate) {
    if (slotsLeft <= 0) {
      toast.error(multiple ? `Maximum ${maxFiles} images` : "Une seule image");
      return;
    }
    setImporting(item.imageUrl);
    try {
      const res = await fetch("/api/admin/ai/import-image", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          imageUrl: item.imageUrl,
          sourceUrl:
            item.sourceUrl ||
            (item.domain ? `https://${item.domain.replace(/^www\./, "")}/` : null),
          removeWhiteBg: cutout,
        }),
      });
      const data = (await res.json()) as {
        url?: string;
        error?: string;
        removedWhiteBg?: boolean;
      };
      if (!res.ok || !data.url) throw new Error(data.error || "Import impossible");

      const id = `web-${crypto.randomUUID()}`;
      if (!multiple) {
        setKept([{ id, url: data.url }]);
        setPending((prev) => {
          prev.forEach((p) => URL.revokeObjectURL(p.preview));
          return [];
        });
      } else {
        setKept((prev) => [...prev, { id, url: data.url! }]);
      }
      toast.success(
        data.removedWhiteBg
          ? "Image importée (fond blanc retiré)"
          : item.sourceUrl
            ? "Image importée — pensez à l’attribution source"
            : "Image importée"
      );
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Import impossible");
    } finally {
      setImporting(null);
    }
  }

  return (
    <div className={cn("space-y-3", className)}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm font-medium">{label}</p>
        <div className="flex flex-wrap items-center gap-2">
          <label className="inline-flex items-center gap-1.5 rounded-full border border-border px-2.5 py-1 text-[11px] text-muted-foreground">
            <input
              type="checkbox"
              checked={cutout}
              onChange={(e) => setCutout(e.target.checked)}
              className="h-3.5 w-3.5 rounded border-border"
            />
            Fond transparent
          </label>
          <button
            type="button"
            onClick={() => void searchWeb()}
            disabled={webBusy || busy || !(searchQuery || "").trim()}
            className="inline-flex items-center gap-1.5 rounded-full border border-border px-2.5 py-1 text-[11px] text-muted-foreground hover:bg-secondary hover:text-foreground disabled:opacity-50"
          >
            {webBusy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Globe className="h-3.5 w-3.5" />}
            Web
          </button>
          <a
            href={googleImagesSearchUrl((searchQuery || "").trim() || "product")}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 rounded-full border border-border px-2.5 py-1 text-[11px] text-muted-foreground hover:bg-secondary hover:text-foreground"
            title="Recherche exacte sur Google Images"
          >
            Google
          </a>
          <p className="text-[11px] text-muted-foreground">
            {multiple ? `1–${maxFiles} images` : "1 image"} · WebP haute qualité
          </p>
        </div>
      </div>

      {kept.map((img) => (
        <input key={img.id} type="hidden" name={keepName} value={img.id} />
      ))}

      {/* Keep remote-imported blob URLs when editing/creating */}
      {kept
        .filter((img) => img.id.startsWith("web-"))
        .map((img) => (
          <input key={`url-${img.id}`} type="hidden" name="imageUrls" value={img.url} />
        ))}

      <input ref={submitRef} type="file" name={name} multiple={multiple} className="hidden" tabIndex={-1} />

      <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
        {kept.map((img, index) => (
          <div
            key={img.id}
            className="relative aspect-square overflow-hidden rounded-xl border border-border"
            style={{
              backgroundImage:
                "linear-gradient(45deg,#d4d4d8 25%,transparent 25%),linear-gradient(-45deg,#d4d4d8 25%,transparent 25%),linear-gradient(45deg,transparent 75%,#d4d4d8 75%),linear-gradient(-45deg,transparent 75%,#d4d4d8 75%)",
              backgroundSize: "12px 12px",
              backgroundPosition: "0 0,0 6px,6px -6px,-6px 0",
              backgroundColor: "#f4f4f5",
            }}
          >
            <Image src={img.url} alt="" fill className="object-contain p-1" sizes="120px" />
            {index === 0 && pending.length === 0 && (
              <span className="absolute left-1.5 top-1.5 rounded-full bg-background/90 px-1.5 py-0.5 text-[10px]">
                Cover
              </span>
            )}
            <button
              type="button"
              onClick={() => setKept((prev) => prev.filter((x) => x.id !== img.id))}
              className="absolute right-1.5 top-1.5 rounded-full bg-background/90 p-1"
              aria-label="Retirer"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        ))}

        {pending.map((item, index) => (
          <div
            key={item.key}
            className="relative aspect-square overflow-hidden rounded-xl border border-border"
            style={{
              backgroundImage:
                "linear-gradient(45deg,#d4d4d8 25%,transparent 25%),linear-gradient(-45deg,#d4d4d8 25%,transparent 25%),linear-gradient(45deg,transparent 75%,#d4d4d8 75%),linear-gradient(-45deg,transparent 75%,#d4d4d8 75%)",
              backgroundSize: "12px 12px",
              backgroundPosition: "0 0,0 6px,6px -6px,-6px 0",
              backgroundColor: "#f4f4f5",
            }}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={item.preview} alt="" className="h-full w-full object-contain p-1" />
            {kept.length === 0 && index === 0 && (
              <span className="absolute left-1.5 top-1.5 rounded-full bg-background/90 px-1.5 py-0.5 text-[10px]">
                Cover
              </span>
            )}
            <button
              type="button"
              onClick={() => removePending(item.key)}
              className="absolute right-1.5 top-1.5 rounded-full bg-background/90 p-1"
              aria-label="Retirer"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        ))}

        {slotsLeft > 0 && (
          <label
            htmlFor={pickerId}
            className={cn(
              "flex aspect-square cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-border bg-card text-muted-foreground transition-colors hover:bg-secondary",
              busy && "pointer-events-none opacity-60",
              needsImage && "border-destructive/50"
            )}
          >
            {busy ? <Loader2 className="h-5 w-5 animate-spin" /> : <ImagePlus className="h-5 w-5" />}
            <span className="px-2 text-center text-[11px]">{busy ? "Optimisation…" : "Ajouter"}</span>
          </label>
        )}
      </div>

      {webBusy && (
        <p className="flex items-center gap-2 text-xs text-muted-foreground">
          <Loader2 className="h-3.5 w-3.5 animate-spin" /> Recherche d’images…
        </p>
      )}

      {googleFallback && !webBusy && (
        <a
          href={googleImagesSearchUrl((searchQuery || "").trim())}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center justify-center gap-2 rounded-full border border-border px-4 py-2 text-sm text-muted-foreground hover:bg-secondary hover:text-foreground"
        >
          <Globe className="h-4 w-4" />
          Chercher sur Google Images
        </a>
      )}

      {webOpen && candidates.length > 0 && (
        <div className="rounded-2xl border border-border bg-card p-3">
          <div className="mb-2 flex items-center justify-between gap-2">
            <p className="text-xs font-medium">Images web</p>
            <button
              type="button"
              className="text-[11px] text-muted-foreground hover:text-foreground"
              onClick={() => setWebOpen(false)}
            >
              Fermer
            </button>
          </div>

          {report && (
            <div className="mb-3 space-y-1.5 rounded-xl border border-border bg-secondary/30 px-3 py-2">
              <div className="flex flex-wrap items-center gap-2 text-[11px]">
                <span
                  className={cn(
                    "rounded-full px-2 py-0.5 font-medium",
                    report.quality === "high" && "bg-emerald-500/15 text-emerald-400",
                    report.quality === "medium" && "bg-amber-500/15 text-amber-400",
                    report.quality === "low" && "bg-destructive/15 text-destructive",
                    report.quality === "empty" && "bg-secondary text-muted-foreground"
                  )}
                >
                  {QUALITY_LABEL[report.quality]}
                </span>
                {report.avgScore != null && (
                  <span className="text-muted-foreground">
                    score {Math.round(report.avgScore * 100)}%
                  </span>
                )}
                <span className="text-muted-foreground">
                  {report.totalKept} gardée{report.totalKept > 1 ? "s" : ""}
                  {report.totalFiltered > 0
                    ? ` · ${report.totalFiltered} filtrée${report.totalFiltered > 1 ? "s" : ""}`
                    : ""}
                </span>
              </div>
              <p className="truncate text-[11px] text-muted-foreground" title={report.searchQuery}>
                Requête: {report.cleanedQuery}
              </p>
              <div className="flex flex-wrap gap-1">
                {Object.entries(report.byProvider).map(([provider, count]) => (
                  <span
                    key={provider}
                    className="rounded-full bg-background px-2 py-0.5 text-[10px] text-muted-foreground"
                  >
                    {PROVIDER_LABEL[provider] || provider} {count}
                  </span>
                ))}
                {brokenUrls.size > 0 && (
                  <span className="rounded-full bg-destructive/10 px-2 py-0.5 text-[10px] text-destructive">
                    {brokenUrls.size} cassée{brokenUrls.size > 1 ? "s" : ""}
                  </span>
                )}
              </div>
              {report.warnings.length > 0 && (
                <p className="text-[11px] text-amber-400/90">{report.warnings[0]}</p>
              )}
            </div>
          )}

          <p className="mb-2 text-[11px] text-muted-foreground">
            Cliquez pour agrandir, puis importez si OK. Vérifiez les droits d’usage.
          </p>
          <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
            {candidates
              .filter((item) => !brokenUrls.has(item.imageUrl))
              .map((item) => (
                <button
                  key={item.imageUrl}
                  type="button"
                  onClick={() => setPreview(item)}
                  className="group relative aspect-square overflow-hidden rounded-xl border border-border bg-secondary text-left"
                  title={item.title || "Aperçu"}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={item.imageUrl}
                    alt=""
                    className="h-full w-full object-cover"
                    onError={() =>
                      setBrokenUrls((prev) => {
                        const next = new Set(prev);
                        next.add(item.imageUrl);
                        return next;
                      })
                    }
                  />
                  <span className="absolute inset-0 flex items-center justify-center bg-black/0 opacity-0 transition-opacity group-hover:bg-black/35 group-hover:opacity-100">
                    <Eye className="h-5 w-5 text-white" />
                  </span>
                  {typeof item.score === "number" && (
                    <span className="absolute left-1 top-1 rounded-full bg-background/90 px-1.5 py-0.5 text-[9px] tabular-nums text-muted-foreground">
                      {Math.round(item.score * 100)}%
                    </span>
                  )}
                  <span className="absolute inset-x-0 bottom-0 bg-background/90 px-1.5 py-1 text-[9px] leading-tight text-muted-foreground">
                    {importing === item.imageUrl
                      ? "Import…"
                      : item.domain || PROVIDER_LABEL[item.provider] || item.provider}
                  </span>
                </button>
              ))}
          </div>
          {brokenUrls.size > 0 &&
            candidates.every((c) => brokenUrls.has(c.imageUrl)) && (
              <p className="mt-2 text-center text-[11px] text-muted-foreground">
                Toutes les miniatures ont échoué — essayez Google Images.
              </p>
            )}
        </div>
      )}

      {preview && (
        <div className="fixed inset-0 z-[80] flex items-center justify-center p-4">
          <button
            type="button"
            className="absolute inset-0 bg-black/70"
            aria-label="Fermer l’aperçu"
            onClick={() => setPreview(null)}
          />
          <div className="relative z-10 flex max-h-[90dvh] w-full max-w-lg flex-col overflow-hidden rounded-2xl border border-border bg-card shadow-2xl">
            <div className="flex items-start justify-between gap-3 border-b border-border px-4 py-3">
              <div className="min-w-0">
                <p className="truncate text-sm font-medium">
                  {preview.title || "Aperçu image"}
                </p>
                <p className="truncate text-[11px] text-muted-foreground">
                  {preview.domain || PROVIDER_LABEL[preview.provider] || preview.provider}
                  {typeof preview.score === "number"
                    ? ` · match ${Math.round(preview.score * 100)}%`
                    : ""}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPreview(null)}
                className="rounded-full p-1 text-muted-foreground hover:bg-secondary hover:text-foreground"
                aria-label="Fermer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="flex min-h-0 flex-1 items-center justify-center bg-secondary/40 p-3">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={preview.imageUrl}
                alt={preview.title || ""}
                className="max-h-[min(60dvh,28rem)] w-auto max-w-full rounded-xl object-contain"
              />
            </div>
            <div className="flex flex-wrap gap-2 border-t border-border p-3">
              {preview.sourceUrl && (
                <a
                  href={preview.sourceUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex h-10 flex-1 items-center justify-center gap-2 rounded-full border border-border px-3 text-sm text-muted-foreground hover:bg-secondary hover:text-foreground"
                >
                  <ExternalLink className="h-4 w-4" />
                  Source
                </a>
              )}
              <Button
                type="button"
                variant="outline"
                className="h-10 flex-1 rounded-full"
                onClick={() => setPreview(null)}
              >
                Annuler
              </Button>
              <Button
                type="button"
                className="h-10 flex-1 rounded-full"
                disabled={importing === preview.imageUrl || slotsLeft <= 0}
                onClick={() => {
                  const item = preview;
                  setPreview(null);
                  void importCandidate(item);
                }}
              >
                {importing === preview.imageUrl ? "Import…" : "Importer"}
              </Button>
            </div>
          </div>
        </div>
      )}

      <input
        ref={pickerRef}
        id={pickerId}
        type="file"
        accept={ACCEPT}
        multiple={multiple}
        className="sr-only"
        onChange={(e) => void onPick(e.target.files)}
      />
      {needsImage && <p className="text-xs text-destructive">Ajoutez au moins une image.</p>}
    </div>
  );
}
