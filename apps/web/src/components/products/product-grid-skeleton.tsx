export function ProductGridSkeleton({ count = 6 }: { count?: number }) {
  return (
    <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} className="overflow-hidden rounded-3xl border border-border bg-panel">
          <div className="skeleton aspect-[4/3] w-full !rounded-none" />
          <div className="p-5">
            <div className="skeleton h-3.5 w-24" />
            <div className="skeleton mt-3 h-5 w-3/4" />
            <div className="skeleton mt-3 h-4 w-full" />
            <div className="skeleton mt-2 h-4 w-2/3" />
            <div className="skeleton mt-5 h-4 w-24" />
          </div>
        </div>
      ))}
    </div>
  );
}

export function CategoryFilterSkeleton() {
  return (
    <div className="my-8 flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
      <div className="flex gap-2 overflow-hidden lg:flex-wrap">
        {[56, 148, 132, 124, 128, 140].map((w, i) => (
          <div key={i} className="skeleton h-10 shrink-0 !rounded-full" style={{ width: w }} />
        ))}
      </div>
      <div className="skeleton h-11 w-full shrink-0 lg:w-64" />
    </div>
  );
}
