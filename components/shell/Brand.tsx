import Image from "next/image";

/**
 * The Promesa lockup (Open P mark and wordmark), from the brand's own files in /public/brand.
 * The logo is never rebuilt in live type. Minimum width is 96px.
 */
export function BrandLockup() {
  return (
    <span className="block">
      <Image src="/brand/promesa-a-lockup-dark.svg" alt="Promesa" width={119} height={26} priority unoptimized className="block h-[26px] w-auto" />
      <span className="mt-0.5 block pl-0.5 text-[11px] leading-tight text-muted">Atlanta United Academy</span>
    </span>
  );
}
