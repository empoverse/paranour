"use client";

export type HashtagOption = { id: string; name: string };

export function HashtagPicker({
  hashtags,
  selectedIds = [],
  name = "hashtagIds",
  label = "Hashtags (optionnel)",
}: {
  hashtags: HashtagOption[];
  selectedIds?: string[];
  name?: string;
  label?: string;
}) {
  if (!hashtags.length) {
    return (
      <p className="rounded-xl border border-dashed border-border px-3 py-3 text-xs text-muted-foreground">
        Aucun hashtag — créez-en dans Studio → Hashtags.
      </p>
    );
  }

  return (
    <fieldset className="rounded-2xl border border-border p-3">
      <legend className="px-1 text-xs text-muted-foreground">{label}</legend>
      <div className="mt-1 flex flex-wrap gap-2">
        {hashtags.map((tag) => (
          <label key={tag.id} className="cursor-pointer">
            <input
              type="checkbox"
              name={name}
              value={tag.id}
              defaultChecked={selectedIds.includes(tag.id)}
              className="peer sr-only"
            />
            <span className="inline-flex items-center rounded-full border border-border px-3 py-1.5 text-xs text-muted-foreground transition-colors peer-checked:border-primary/40 peer-checked:bg-secondary peer-checked:text-foreground hover:bg-secondary/60">
              #{tag.name}
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}
