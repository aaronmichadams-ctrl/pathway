"use client";

import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { ArrowLeft, ArrowRight, X } from "lucide-react";
import type { Dataset, RoleKey } from "@/data/types";
import { ROLE_BY_KEY } from "@/lib/permissions";
import { useApp } from "@/lib/store";
import { Button } from "../ui/button";

export interface TourStep {
  title: string;
  body: string;
  role: RoleKey;
  href: (db: Dataset) => string;
  /** Matches a data-tour attribute on the page */
  anchor: string;
}

export const TOUR_STEPS: TourStep[] = [
  {
    title: "Director dashboard",
    body: "One view of every age group: who is being logged, whose plan is current, growth-phase flags, compliance and academics. The numbers come from what staff do every day, not from extra data entry.",
    role: "director",
    href: () => "/",
    anchor: "dashboard-kpis",
  },
  {
    title: "Coach voice note",
    body: "After training the coach holds one button and talks for a minute. Pathway turns the note into tagged observations per player. The coach edits, confirms and is done before leaving the field.",
    role: "headCoach",
    href: () => "/log",
    anchor: "record",
  },
  {
    title: "Player profile",
    body: "Everything about one player in one place: development plan, observations from every staff member, film, load, academics and compliance. Each role sees only the tabs it should.",
    role: "headCoach",
    href: (db) => `/players/${db.demoPlayerId}`,
    anchor: "profile-tabs",
  },
  {
    title: "Staff board",
    body: "Every department raises what this player needs this week. Load limits from Performance and Medical sit on top as constraints, and the Head Coach approves the final list.",
    role: "headCoach",
    href: (db) => `/staff-board?player=${db.demoPlayerId}`,
    anchor: "weekly-list",
  },
  {
    title: "Depth chart",
    body: "Availability is live. Injured players are locked out, minutes caps and players playing up are flagged, and the XI updates when the formation changes. Drag to reorder, then publish to staff.",
    role: "headCoach",
    href: () => "/depth-chart",
    anchor: "pitch",
  },
  {
    title: "Health alert",
    body: "Prevention alerts explain why they fired: growth rate, load spike, wellness trend. They are suggestions only. Performance and Medical staff approve every change.",
    role: "performance",
    href: () => "/health",
    anchor: "alerts",
  },
  {
    title: "Academics",
    body: "Stewart Lathan sees school status next to the football calendar: who needs support, missing work linked to travel days, and teacher work requests before each trip. Coaches only see on track or needs support.",
    role: "education",
    href: () => "/academics",
    anchor: "academics-kpis",
  },
  {
    title: "Parent report",
    body: "Once a month families get a plain-language summary on their phone: focus areas, progress, clips and a friendly note on growth and load. Parents only ever see their own child.",
    role: "parent",
    href: (db) => `/report/${db.demoPlayerId}`,
    anchor: "report-summary",
  },
];

type Rect = { top: number; left: number; width: number; height: number };

export function TourOverlay() {
  const { tourStep, setTourStep, setRole, db } = useApp();
  const router = useRouter();
  const pathname = usePathname();
  const [rect, setRect] = useState<Rect | null>(null);
  const step = tourStep === null ? null : TOUR_STEPS[tourStep];

  // Switch role and route when the step changes.
  useEffect(() => {
    if (!step) return;
    setRole(step.role);
    router.push(step.href(db));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tourStep]);

  // Find and follow the highlighted element.
  useEffect(() => {
    if (!step) return;
    let scrolled = false;
    const measure = () => {
      const el = document.querySelector<HTMLElement>(`[data-tour="${step.anchor}"]`);
      if (!el) {
        setRect(null);
        return;
      }
      if (!scrolled) {
        scrolled = true;
        el.scrollIntoView({ block: "center", behavior: "smooth" });
      }
      const r = el.getBoundingClientRect();
      setRect({ top: r.top - 6, left: r.left - 6, width: r.width + 12, height: r.height + 12 });
    };
    const id = window.setInterval(measure, 250);
    window.addEventListener("resize", measure);
    return () => {
      window.clearInterval(id);
      window.removeEventListener("resize", measure);
    };
  }, [step, pathname]);

  useEffect(() => {
    if (tourStep === null) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setTourStep(null);
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [tourStep, setTourStep]);

  if (!step || tourStep === null) return null;
  const last = tourStep === TOUR_STEPS.length - 1;

  return (
    <div className="no-print">
      {rect ? (
        <div
          aria-hidden="true"
          className="pointer-events-none fixed z-[60] rounded-xl border-2 border-accent transition-all duration-200"
          style={{ ...rect, boxShadow: "0 0 0 9999px rgba(5, 10, 16, 0.62)" }}
        />
      ) : (
        <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-[60] bg-[rgba(5,10,16,0.45)]" />
      )}
      <div
        role="dialog"
        aria-label={`Demo tour, step ${tourStep + 1} of ${TOUR_STEPS.length}`}
        className="fixed inset-x-3 bottom-3 z-[65] mx-auto max-w-xl rounded-xl border border-accent/60 bg-surface p-4 shadow-2xl"
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider text-accent">
              Step {tourStep + 1} of {TOUR_STEPS.length} · Viewing as {ROLE_BY_KEY[step.role].label}
            </p>
            <h2 className="mt-0.5 font-display text-lg font-semibold text-ink">{step.title}</h2>
          </div>
          <button type="button" aria-label="End tour" onClick={() => setTourStep(null)} className="rounded-md p-1 text-muted hover:bg-raised hover:text-ink">
            <X className="size-4" />
          </button>
        </div>
        <p className="mt-1.5 text-sm text-ink/90">{step.body}</p>
        <div className="mt-3 flex items-center justify-between gap-2">
          <div className="flex gap-1" aria-hidden="true">
            {TOUR_STEPS.map((_, i) => (
              <span key={i} className={`h-1.5 w-5 rounded-full ${i <= tourStep ? "bg-accent" : "bg-line"}`} />
            ))}
          </div>
          <div className="flex gap-2">
            <Button variant="outline" size="sm" disabled={tourStep === 0} onClick={() => setTourStep(tourStep - 1)}>
              <ArrowLeft /> Back
            </Button>
            <Button size="sm" onClick={() => setTourStep(last ? null : tourStep + 1)}>
              {last ? "Finish tour" : "Next"} {!last ? <ArrowRight /> : null}
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
