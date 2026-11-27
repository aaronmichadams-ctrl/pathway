import type { Metadata } from "next";
import Link from "next/link";
import { Compass } from "lucide-react";

export const metadata: Metadata = { title: "Page not found" };

export default function NotFound() {
  return (
    <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-line bg-surface px-6 py-14 text-center">
      <Compass className="mb-3 size-6 text-muted" aria-hidden="true" />
      <h1 className="font-display text-lg font-semibold text-ink">Page not found</h1>
      <p className="mt-1 max-w-md text-sm text-muted">There is no page at this address. Check the link, or head back to the Dashboard.</p>
      <Link href="/" className="mt-4 inline-flex h-9 items-center rounded-lg bg-accent px-4 text-sm font-semibold text-bg hover:bg-accent/90">
        Back to the Dashboard
      </Link>
    </div>
  );
}
