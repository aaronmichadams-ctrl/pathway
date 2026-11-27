/**
 * Pilot timeline, calculated from today's date. Pure date maths with no imports,
 * so it can be unit tested with `npm test`.
 *
 * - Kickoff: the next Friday that is at least 5 days away.
 * - Setup complete: 1 week after kickoff. Week 1 starts 2 weeks after kickoff.
 * - Mid-point review at the start of week 5, pilot ends at the start of week 10,
 *   decision meeting 1 week after that.
 * - The Dec 24 to Jan 1 holiday week is not counted as a pilot week, and no meeting is placed inside it.
 */

export type PilotMilestoneKey = "kickoff" | "setup" | "week1" | "midpoint" | "end" | "decision";

export interface PilotTimeline {
  /** ISO dates (YYYY-MM-DD) */
  dates: Record<PilotMilestoneKey, string>;
  /** Days from today to the kickoff */
  kickoffInDays: number;
  /** True when the kickoff falls in the calendar week (Monday to Sunday) after today's */
  kickoffNextWeek: boolean;
  /** True when the holiday week moved at least one date */
  holidayAdjusted: boolean;
}

const FRIDAY = 5;

function plus(d: Date, days: number): Date {
  const out = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  out.setDate(out.getDate() + days);
  return out;
}

function iso(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

/** Dec 24 to Jan 1 inclusive. */
export function inHolidayBreak(d: Date): boolean {
  return (d.getMonth() === 11 && d.getDate() >= 24) || (d.getMonth() === 0 && d.getDate() === 1);
}

/** A 7 day pilot week is the holiday week when it contains Dec 28, the middle of the break. Exactly one week a year does. */
export function isHolidayWeek(start: Date): boolean {
  for (let i = 0; i < 7; i++) {
    const d = plus(start, i);
    if (d.getMonth() === 11 && d.getDate() === 28) return true;
  }
  return false;
}

function mondayOf(d: Date): Date {
  return plus(d, -((d.getDay() + 6) % 7));
}

export function pilotTimeline(today: Date): PilotTimeline {
  let adjusted = false;
  const clearOfBreak = (d: Date) => {
    while (inHolidayBreak(d)) {
      d = plus(d, 7);
      adjusted = true;
    }
    return d;
  };

  let untilFriday = (FRIDAY - today.getDay() + 7) % 7;
  if (untilFriday < 5) untilFriday += 7;
  const kickoff = clearOfBreak(plus(today, untilFriday));
  const setup = clearOfBreak(plus(kickoff, 7));

  // Start of pilot week n, counting only weeks that are not the holiday week.
  let start = plus(setup, 7);
  const weekStarts: Date[] = [];
  while (weekStarts.length < 10) {
    // The holiday week is not counted, and week 1 never starts on a holiday.
    if (isHolidayWeek(start) || (weekStarts.length === 0 && inHolidayBreak(start))) adjusted = true;
    else weekStarts.push(start);
    start = plus(start, 7);
  }
  const decision = clearOfBreak(plus(weekStarts[9], 7));

  const kickoffInDays = Math.round((kickoff.getTime() - plus(today, 0).getTime()) / 86400000);
  return {
    dates: {
      kickoff: iso(kickoff),
      setup: iso(setup),
      week1: iso(weekStarts[0]),
      midpoint: iso(weekStarts[4]),
      end: iso(weekStarts[9]),
      decision: iso(decision),
    },
    kickoffInDays,
    kickoffNextWeek: iso(mondayOf(kickoff)) === iso(plus(mondayOf(today), 7)),
    holidayAdjusted: adjusted,
  };
}
