import Image from "next/image";
import { BrandLockup } from "./Brand";

/** Branded skeleton of the app shell, shown while the sample data is built in the browser. */
export function ShellSkeleton() {
  const bar = "animate-pulse rounded-md bg-raised";
  return (
    <div className="flex min-h-screen flex-col bg-bg" role="status" aria-live="polite" aria-label="Loading Promesa">
      <div className="border-b border-line bg-[#0e1621] px-3 py-1.5 text-center text-xs text-muted">
        Demo build. Every player and every number is invented sample data. Not affiliated with or endorsed by Atlanta United FC.
      </div>
      <div className="flex flex-1">
        <div className="hidden w-56 shrink-0 border-r border-line bg-surface p-3 lg:block">
          <div className="px-1 py-1">
            <BrandLockup />
          </div>
          <div className="mt-5 space-y-2.5">
            {Array.from({ length: 10 }, (_, i) => (
              <div key={i} className={`${bar} h-7`} style={{ width: `${62 + ((i * 13) % 30)}%` }} />
            ))}
          </div>
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-3 border-b border-line bg-surface px-3 py-2.5 lg:px-5">
            <span className="lg:hidden">
              <Image src="/brand/promesa-mark-dark.svg" alt="" width={32} height={32} unoptimized />
            </span>
            <div className={`${bar} h-9 w-28`} />
            <div className={`${bar} h-9 max-w-xs flex-1`} />
            <div className={`${bar} ml-auto h-9 w-36`} />
          </div>
          <div className="px-3 py-6 lg:px-6">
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
      <span className="sr-only">Loading Promesa</span>
    </div>
  );
}
