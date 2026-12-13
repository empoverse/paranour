export default function ProductLoading() {
  return (
    <div className="mx-auto grid max-w-6xl animate-pulse gap-10 px-4 py-10 md:grid-cols-2">
      <div className="space-y-3">
        <div className="aspect-[4/5] rounded-[1.5rem] bg-muted" />
        <div className="grid grid-cols-4 gap-2">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="aspect-square rounded-xl bg-muted" />
          ))}
        </div>
      </div>
      <div className="space-y-4">
        <div className="h-4 w-24 rounded bg-muted" />
        <div className="h-10 w-3/4 rounded-xl bg-muted" />
        <div className="h-8 w-28 rounded bg-muted" />
        <div className="h-32 w-full rounded-xl bg-muted" />
        <div className="flex gap-3">
          <div className="h-10 w-40 rounded-md bg-muted" />
          <div className="h-10 w-28 rounded-md bg-muted" />
        </div>
      </div>
    </div>
  );
}
