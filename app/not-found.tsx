import Link from "next/link";

export default function NotFound() {
  return (
    <div className="rounded-xl border border-dashed border-line bg-surface px-6 py-14 text-center">
      <h1 className="font-display text-2xl font-semibold text-ink">Page not found</h1>
      <p className="mt-1 text-sm text-muted">That page is not part of the demo.</p>
      <Link href="/" className="mt-4 inline-block rounded-lg bg-accent px-4 py-2 text-sm font-semibold text-bg">
        Back to the dashboard
      </Link>
    </div>
  );
}
