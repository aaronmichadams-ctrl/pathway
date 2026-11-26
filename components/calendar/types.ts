import type { Session } from "@/data/types";
import type { Tone } from "@/components/ui/badge";

export type CalendarKind = Session["type"] | "school";

/** Label, badge tone and left-border color per calendar item type. The label is always shown, so color is never the only signal. */
export const SESSION_TYPE: Record<CalendarKind, { label: string; tone: Tone; bar: string }> = {
  training: { label: "Training", tone: "teal", bar: "border-l-teal" },
  match: { label: "Match", tone: "accent", bar: "border-l-accent" },
  gym: { label: "Gym", tone: "info", bar: "border-l-info" },
  recovery: { label: "Recovery", tone: "success", bar: "border-l-success" },
  studyHall: { label: "Study hall", tone: "neutral", bar: "border-l-pos-gk" },
  travel: { label: "Travel", tone: "warning", bar: "border-l-warning" },
  school: { label: "School", tone: "neutral", bar: "border-l-muted" },
};

export const CALENDAR_KINDS: CalendarKind[] = ["training", "match", "gym", "recovery", "studyHall", "travel", "school"];

/** "5:45 PM" to minutes after midnight, for sorting. */
export function timeToMinutes(t: string): number {
  const m = t.match(/(\d+):(\d+)\s*(AM|PM)/i);
  if (!m) return 0;
  let h = Number(m[1]) % 12;
  if (m[3].toUpperCase() === "PM") h += 12;
  return h * 60 + Number(m[2]);
}
