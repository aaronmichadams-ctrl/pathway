// All mock dates are offsets from "today" so the demo never looks stale.
const DAY = 86400000;

export function startOfToday(): Date {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  return d;
}

export function toIso(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export function parseIso(iso: string): Date {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
}

export function addDays(base: Date, days: number): Date {
  const d = new Date(base);
  d.setDate(d.getDate() + days);
  return d;
}

/** ISO date for today plus an offset in days. */
export function isoIn(days: number, base: Date = startOfToday()): string {
  return toIso(addDays(base, days));
}

export function daysFromToday(iso: string): number {
  return Math.round((parseIso(iso).getTime() - startOfToday().getTime()) / DAY);
}

export function fmtDate(iso: string, opts: Intl.DateTimeFormatOptions = { month: "short", day: "numeric" }): string {
  return parseIso(iso).toLocaleDateString("en-US", opts);
}

export function fmtDateLong(iso: string): string {
  return fmtDate(iso, { weekday: "short", month: "short", day: "numeric" });
}

export function fmtMonth(iso: string): string {
  return fmtDate(iso, { month: "long", year: "numeric" });
}

/** "Today", "Tomorrow", "in 5 days", "3 days ago". */
export function relDay(iso: string): string {
  const n = daysFromToday(iso);
  if (n === 0) return "Today";
  if (n === 1) return "Tomorrow";
  if (n === -1) return "Yesterday";
  return n > 0 ? `in ${n} days` : `${-n} days ago`;
}

export function ageOn(birthIso: string, on: Date = startOfToday()): number {
  const b = parseIso(birthIso);
  let age = on.getFullYear() - b.getFullYear();
  const m = on.getMonth() - b.getMonth();
  if (m < 0 || (m === 0 && on.getDate() < b.getDate())) age--;
  return age;
}

/** Days until the next occurrence of the 18th birthday. Negative if already 18. */
export function daysUntil18(birthIso: string): number {
  const b = parseIso(birthIso);
  const d18 = new Date(b.getFullYear() + 18, b.getMonth(), b.getDate());
  return Math.round((d18.getTime() - startOfToday().getTime()) / DAY);
}
