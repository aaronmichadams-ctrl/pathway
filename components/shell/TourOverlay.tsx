"use client";

import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, RotateCcw, X } from "lucide-react";
import type { Dataset, RoleKey } from "@/data/types";
import { approveHeroAlert, approveWeeklyList, saveHeroNote } from "@/lib/actions";
import { canOpen, ROLE_BY_KEY } from "@/lib/permissions";
import { useApp, type TeamFilter } from "@/lib/store";
import { cn } from "@/lib/utils";
import { Button } from "../ui/button";

export interface TourStep {
  title: string;
  body: string;
  role: RoleKey;
  href: (db: Dataset) => string;
  /** Matches data-tour attributes on the page. The first one found is highlighted. */
  anchors: string[];
  /**
   * Makes sure the actions from earlier steps have happened (idempotent),
   * so later steps always show the result even if the presenter skipped ahead.
   */
  prepare?: (db: Dataset) => Dataset;
}

const hero = (db: Dataset) => db.demoPlayerId;

export const TOUR_STEPS: TourStep[] = [
  {
    title: "Director dashboard",
    body: "Javier's Monday morning: who is being logged, whose plan is current, growth-phase flags, compliance and academics across every age group. We will follow one U15 midfielder, Marcus Reed, through the system.",
    role: "director",
    href: () => "/",
    anchors: ["dashboard-kpis"],
  },
  {
    title: "Methodology builder",
    body: "The game model lives here, owned by the Director of Methodology. This is the principle Marcus is working on: Defending in transition, counter-press within 5 seconds. Every note, focus area and session can link back to it.",
    role: "director",
    href: () => "/methodology?principle=p-counterpress",
    anchors: ["methodology-principle", "methodology-model"],
  },
  {
    title: "Coach voice note",
    body: "After U15 training Steven Covino holds one button and talks. Hold the record button, release, then confirm. If you skip it, the tour saves the note for you: \"Marcus was brave on the ball today, still drifting central when we lose it.\"",
    role: "headCoach",
    href: () => "/log",
    anchors: ["record"],
  },
  {
    title: "Marcus's profile",
    body: "The note is now on Marcus's timeline, split into two observations and linked to the Defending in transition principle. Nobody typed anything.",
    role: "headCoach",
    href: (db) => `/players/${hero(db)}?tab=observations`,
    anchors: ["profile-observations", "profile-tabs"],
    prepare: saveHeroNote,
  },
  {
    title: "Staff board",
    body: "Every department's input on Marcus in one place: Covino, McIlroy, Performance, the IDP coach and the Director. The sprint load limit sits on top as a constraint, and the Head Coach approves the weekly list.",
    role: "headCoach",
    href: (db) => `/staff-board?player=${hero(db)}`,
    anchors: ["weekly-list"],
  },
  {
    title: "Health and load",
    body: "Ashton Miller sees a high alert for Marcus: rapid growth plus a sprint load spike, with a suggested 60 minute cap. It is a suggestion only. Approve it here, or the tour approves it when you move on.",
    role: "performance",
    href: () => "/health",
    anchors: ["hero-alert", "alerts"],
    prepare: (db) => approveWeeklyList(db, hero(db)),
  },
  {
    title: "Depth chart",
    body: "Back with the Head Coach, Marcus is still the first-choice DM but now carries an orange 60 minute cap. Nobody picks a team off an out-of-date list.",
    role: "headCoach",
    href: () => "/depth-chart",
    anchors: ["hero-depth", "pitch"],
    prepare: approveHeroAlert,
  },
  {
    title: "Parent report",
    body: "Marcus's parent gets the plain-language version on a phone: he is in a growth phase, his load is lighter for now, here are his three focus areas and clips. A parent only ever sees their own child.",
    role: "parent",
    href: (db) => `/report/${hero(db)}`,
    anchors: ["report-summary"],
  },
  {
    title: "Your feedback",
    body: "That is the demo, all of it on invented sample data. Feedback is the only ask: what would help your staff, what is missing and what is wrong. If it proves useful and the club wants one, this page outlines a small pilot that could start around January 1.",
    role: "director",
    href: () => "/pilot",
    anchors: ["pilot-next", "pilot-scope"],
  },
];

type Rect = { top: number; left: number; width: number; height: number };

export function TourOverlay() {
  const { tourStep, setTourStep, role, setRole, team, setTeam, teamLock, db, update, resetDemo, toast } = useApp();
  const router = useRouter();
  const pathname = usePathname();
  const [rect, setRect] = useState<Rect | null>(null);
  // The popup sits at the bottom of the screen and moves to the top when it would cover the highlighted element.
  const [placeTop, setPlaceTop] = useState(false);
  const popupRef = useRef<HTMLDivElement>(null);
  // Role and team filter the viewer had before the tour, restored when it ends.
  const before = useRef<{ role: RoleKey; team: TeamFilter | null } | null>(null);
  const step = tourStep === null ? null : TOUR_STEPS[tourStep];

  // Switch role and route when the step changes.
  useEffect(() => {
    if (!step || tourStep === null) {
      // Tour finished or closed: give the viewer their own role and team filter back.
      const b = before.current;
      if (!b) return;
      before.current = null;
      setRole(b.role);
      if (b.team) setTeam(b.team);
      if (!canOpen(b.role, pathname, db)) router.push("/");
      return;
    }
    if (!before.current) {
      before.current = { role, team: teamLock ? null : team };
      // The story follows a U15 player, so a team filter left on another age group would hide him.
      setTeam("All");
    }
    // Apply the actions of this and every earlier step, so the story is always consistent.
    update((d) => TOUR_STEPS.slice(0, tourStep + 1).reduce((acc, s) => (s.prepare ? s.prepare(acc) : acc), d));
    setRole(step.role);
    router.push(step.href(db));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tourStep]);

  // Find and follow the highlighted element.
  useEffect(() => {
    if (!step) return;
    let scrolled = false;
    let lastTop: number | null = null;
    const measure = () => {
      const el = step.anchors.map((a) => document.querySelector<HTMLElement>(`[data-tour="${a}"]`)).find(Boolean);
      if (!el) {
        setRect(null);
        setPlaceTop(false);
        return;
      }
      if (!scrolled) {
        scrolled = true;
        el.scrollIntoView({ block: "center", behavior: "smooth" });
      }
      const r = el.getBoundingClientRect();
      setRect({ top: r.top - 6, left: r.left - 6, width: r.width + 12, height: r.height + 12 });
      // Once scrolling has settled, check whether the popup would sit on top of the highlight.
      if (lastTop !== null && Math.abs(lastTop - r.top) < 1) {
        const h = popupRef.current?.offsetHeight ?? 220;
        const bottomGap = window.innerWidth >= 1024 ? 12 : 72;
        const popupTop = window.innerHeight - bottomGap - h;
        setPlaceTop(r.bottom > popupTop - 8 && r.top >= h + 24);
      }
      lastTop = r.top;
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
        ref={popupRef}
        role="dialog"
        aria-label={`Demo tour, step ${tourStep + 1} of ${TOUR_STEPS.length}`}
        className={cn(
          "fixed inset-x-3 z-[65] mx-auto max-h-[calc(100dvh-6rem)] max-w-xl overflow-y-auto rounded-xl border border-accent/60 bg-surface p-4 shadow-2xl",
          placeTop ? "top-3" : "bottom-[4.5rem] lg:bottom-3",
        )}
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider text-accent-text">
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
          <div className="flex flex-wrap justify-end gap-2">
            {last ? (
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  before.current = null;
                  resetDemo();
                  router.push("/");
                  toast("Demo reset to the seeded state.", "info");
                }}
              >
                <RotateCcw /> Reset demo
              </Button>
            ) : null}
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
