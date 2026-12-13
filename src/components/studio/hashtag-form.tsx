"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { saveHashtag } from "@/lib/actions/admin";
import { Button } from "@/components/ui/button";

export type HashtagFormValue = {
  id: string;
  name: string;
  description: string | null;
};

export function HashtagForm({
  hashtag,
  onSuccess,
}: {
  hashtag?: HashtagFormValue;
  onSuccess?: () => void;
}) {
  const [pending, start] = useTransition();
  const router = useRouter();

  return (
    <form
      className="grid gap-3"
      action={(fd) =>
        start(async () => {
          try {
            if (hashtag) fd.set("id", hashtag.id);
            await saveHashtag(fd);
            toast.success(hashtag ? "Hashtag mis à jour" : "Hashtag créé");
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
        defaultValue={hashtag?.name}
        placeholder="nom-du-tag"
        className="h-11 rounded-xl border border-border bg-card px-3"
      />
      <p className="text-[11px] text-muted-foreground">Sans # — normalisé automatiquement.</p>
      <textarea
        name="description"
        rows={3}
        defaultValue={hashtag?.description ?? ""}
        placeholder="Description (optionnel)"
        className="rounded-xl border border-border bg-card px-3 py-2 text-sm"
      />
      <Button type="submit" disabled={pending} className="w-full rounded-full">
        {pending ? "Enregistrement…" : "Enregistrer"}
      </Button>
    </form>
  );
}
