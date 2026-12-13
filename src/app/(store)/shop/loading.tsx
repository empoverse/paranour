export default function ShopLoading() {
  return (
    <div className="mx-auto max-w-6xl animate-pulse px-4 py-10">
      <div className="h-10 w-48 rounded-xl bg-muted" />
      <div className="mt-6 flex flex-col gap-3 sm:flex-row">
        <div className="h-12 flex-1 rounded-full bg-muted" />
        <div className="h-12 w-48 rounded-full bg-muted" />
        <div className="h-12 w-28 rounded-full bg-muted" />
      </div>
      <div className="mt-8 grid grid-cols-2 gap-4 md:grid-cols-4">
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
