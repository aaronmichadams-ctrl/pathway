"use client";

import Link from "next/link";
import { BookOpen } from "lucide-react";
import { principleById } from "@/lib/selectors";
import { useApp } from "@/lib/store";
import { canOpen } from "@/lib/permissions";
import { cn } from "@/lib/utils";

/** Small chip that links an observation, focus area or drill to a methodology principle. */
export function PrincipleChip({ principleId, className }: { principleId?: string; className?: string }) {
  const { db, role } = useApp();
  const principle = principleById(db, principleId);
  if (!principle) return null;
  const cls = cn(
    "inline-flex items-center gap-1 rounded-full border border-teal/40 bg-teal/10 px-2 py-0.5 text-[11px] font-medium leading-4 text-[#5fd3c5] whitespace-nowrap",
    className,
  );
  const body = (
    <>
      <BookOpen className="size-3" aria-hidden="true" />
      {principle.name}
    </>
  );
  // Parents and players do not see the methodology page, so the chip is plain text for them.
  if (!canOpen(role, "/methodology", db)) return <span className={cls}>{body}</span>;
  return (
    <Link href={`/methodology?principle=${principle.id}`} className={cn(cls, "hover:bg-teal/20")} title={`Methodology principle: ${principle.statement}`}>
      {body}
    </Link>
  );
}
