/** Branded skeleton of the app shell, shown while the sample data is built in the browser. */
export function ShellSkeleton() {
  const bar = "animate-pulse rounded-md bg-raised";
  return (
    <div className="flex min-h-screen flex-col bg-bg" role="status" aria-live="polite" aria-label="Loading Pathway">
      <div className="border-b border-line bg-[#0a111a] px-3 py-1.5 text-center text-xs text-muted">
        Demo build. Sample data. Not affiliated with or endorsed by Atlanta United FC.
      </div>
      <div className="flex flex-1">
        <div className="hidden w-56 shrink-0 border-r border-line bg-surface p-3 md:block">
          <div className="flex items-center gap-2.5 px-1 py-1">
            <span className="flex size-8 items-center justify-center rounded-lg bg-accent font-display text-base font-bold text-bg" aria-hidden="true">
              P
            </span>
            <span>
              <span className="block font-display text-base font-semibold leading-tight text-ink">Pathway</span>
              <span className="block text-[11px] leading-tight text-muted">Atlanta United Academy</span>
            </span>
          </div>
          <div className="mt-5 space-y-2.5">
            {Array.from({ length: 10 }, (_, i) => (
              <div key={i} className={`${bar} h-7`} style={{ width: `${62 + ((i * 13) % 30)}%` }} />
            ))}
          </div>
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-3 border-b border-line bg-surface px-3 py-2.5 md:px-5">
            <span className="flex size-8 items-center justify-center rounded-lg bg-accent font-display text-base font-bold text-bg md:hidden" aria-hidden="true">
              P
            </span>
            <div className={`${bar} h-9 w-28`} />
            <div className={`${bar} h-9 max-w-xs flex-1`} />
            <div className={`${bar} ml-auto h-9 w-36`} />
          </div>
          <div className="px-3 py-6 md:px-6">
            <div className={`${bar} h-8 w-56`} />
            <div className={`${bar} mt-2 h-4 w-72 max-w-full`} />
            <div className="mt-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
              {Array.from({ length: 4 }, (_, i) => (
                <div key={i} className="h-24 animate-pulse rounded-xl border border-line bg-surface" />
              ))}
            </div>
            <div className="mt-4 h-72 animate-pulse rounded-xl border border-line bg-surface" />
          </div>
        </div>
      </div>
      <span className="sr-only">Loading Pathway</span>
    </div>
  );
}
