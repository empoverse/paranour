export default function StoreLoading() {
  return (
    <div className="mx-auto max-w-6xl animate-pulse px-4 py-12">
      <div className="grid gap-10 md:grid-cols-2">
        <div className="space-y-4">
          <div className="h-4 w-32 rounded bg-muted" />
          <div className="h-12 w-full rounded-xl bg-muted" />
          <div className="h-12 w-3/4 rounded-xl bg-muted" />
          <div className="h-20 w-full rounded-xl bg-muted" />
          <div className="flex gap-3">
            <div className="h-11 w-36 rounded-full bg-muted" />
            <div className="h-11 w-40 rounded-full bg-muted" />
          </div>
        </div>
        <div className="aspect-[4/5] rounded-[2rem] bg-muted md:aspect-[5/6]" />
      </div>
      <div className="mt-16 grid grid-cols-2 gap-4 md:grid-cols-4">
        {Array.from({ length: 8 }).map((_, i) => (
          <div key={i} className="overflow-hidden rounded-2xl border">
            <div className="aspect-[4/5] bg-muted" />
            <div className="space-y-2 p-4">
              <div className="h-4 w-3/4 rounded bg-muted" />
              <div className="h-4 w-1/3 rounded bg-muted" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
