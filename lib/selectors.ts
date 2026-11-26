import type { ComplianceItem, Dataset, Player, Principle, Reminder, ReminderType, RoleKey, Session, TeamKey } from "@/data/types";
import { isoIn } from "./dates";

type TK = TeamKey;

export const playerById = (db: Dataset, id: string): Player | undefined => db.players.find((p) => p.id === id);

export const squadOf = (db: Dataset, team: TeamKey): Player[] => db.players.filter((p) => p.team === team || p.playingUpTo === team);

export const activeInjury = (db: Dataset, playerId: string) => db.injuries.find((i) => i.playerId === playerId && i.active);

/** Open compliance items that block something, for a player and their guardian. */
export function blockersFor(db: Dataset, playerId: string, what: "travel" | "training" | "match"): { item: ComplianceItem; name: string }[] {
  return db.complianceItems
    .filter((c) => c.subjectId === playerId && c.group !== "staff" && c.status === "overdue")
    .map((item) => ({ item, req: db.requirements.find((r) => r.id === item.requirementId) }))
    .filter((x) => x.req?.blocks.includes(what))
    .map((x) => ({ item: x.item, name: x.req!.name }));
}

/** Reminders for a role, respecting the per-type toggles in Settings and the team scope. */
export function remindersFor(
  db: Dataset,
  role: RoleKey,
  settings: Record<ReminderType, boolean>,
  teamLock: TeamKey | null,
): Reminder[] {
  return db.reminders.filter(
    (r) => r.roles.includes(role) && settings[r.type] && (!teamLock || !r.team || r.team === teamLock),
  );
}

export function complianceRate(items: ComplianceItem[]): number {
  const counted = items.filter((i) => i.status !== "upcoming");
  if (!counted.length) return 100;
  return Math.round((counted.filter((i) => i.status === "complete" || i.status === "dueSoon").length / counted.length) * 100);
}

export const STATUS_LABEL: Record<Player["status"], string> = {
  available: "Available",
  injured: "Injured",
  modified: "Modified training",
  capped: "Minutes capped",
};

/* ---------------- Round 2 selectors ---------------- */


export type AttendanceStatus = "present" | "late" | "excused" | "unexcused" | "rehab";
export const ATTENDANCE_LABEL: Record<AttendanceStatus, string> = {
  present: "Present",
  late: "Late",
  excused: "Absent (excused)",
  unexcused: "Absent (unexcused)",
  rehab: "Rehab",
};

/** Attendance for one player at one session. Default is Present; injured players show as Rehab. */
export function attendanceStatus(db: Dataset, session: Session, player: Player): AttendanceStatus {
  const mark = db.attendance[session.id]?.[player.id];
  if (mark) return mark;
  const inj = db.injuries.find((i) => i.playerId === player.id && i.active);
  if (inj && session.date >= inj.date) return "rehab";
  return "present";
}

/** "Attended 14 of 16": team training sessions in the last 4 weeks. Late counts as attended. */
export function attendanceSummary(db: Dataset, playerId: string): { attended: number; total: number; pct: number } {
  const player = db.players.find((p) => p.id === playerId);
  if (!player) return { attended: 0, total: 0, pct: 0 };
  const sessions = db.sessions.filter((s) => s.team === player.team && s.type === "training" && s.date < db.generatedFor);
  const attended = sessions.filter((s) => {
    const st = attendanceStatus(db, s, player);
    return st === "present" || st === "late";
  }).length;
  return { attended, total: sessions.length, pct: sessions.length ? Math.round((attended / sessions.length) * 100) : 100 };
}

/** True when the player was present at a training session or match in the last 7 days. */
export function presentThisWeek(db: Dataset, player: Player): boolean {
  const from = isoIn(-7);
  return db.sessions.some((s) => {
    if (s.team !== player.team || s.date < from || s.date >= db.generatedFor || (s.type !== "training" && s.type !== "match")) return false;
    const st = attendanceStatus(db, s, player);
    return st === "present" || st === "late";
  });
}

/** Players who were present this week but have no note in 7 days. */
export const needsNote = (db: Dataset, player: Player) => player.lastLoggedDaysAgo > 7 && presentThisWeek(db, player);

export const principleById = (db: Dataset, id?: string): Principle | undefined => (id ? db.principles.find((p) => p.id === id) : undefined);

/** Observations (last 30 days) and focus areas that reference each principle, by team. */
export function principleCoverage(db: Dataset): Record<string, { observations: number; focusAreas: number; byTeam: Partial<Record<TK, number>> }> {
  const from = isoIn(-30);
  const teamOf = new Map(db.players.map((p) => [p.id, p.team]));
  const out: Record<string, { observations: number; focusAreas: number; byTeam: Partial<Record<TK, number>> }> = {};
  for (const p of db.principles) out[p.id] = { observations: 0, focusAreas: 0, byTeam: {} };
  const bump = (id: string | undefined, playerId: string, key: "observations" | "focusAreas") => {
    if (!id || !out[id]) return;
    out[id][key] += 1;
    const t = teamOf.get(playerId);
    if (t) out[id].byTeam[t] = (out[id].byTeam[t] ?? 0) + 1;
  };
  db.observations.forEach((o) => o.date >= from && bump(o.principleId, o.playerId, "observations"));
  db.focusAreas.forEach((f) => bump(f.principleId, f.playerId, "focusAreas"));
  return out;
}

/** What roles without welfare access see on a profile. */
export function welfareStatus(db: Dataset, playerId: string): "No action needed" | "Follow-up scheduled" {
  return db.welfareCheckins.some((w) => w.playerId === playerId && w.followUp && w.followUp >= db.generatedFor) ? "Follow-up scheduled" : "No action needed";
}

/** Season minutes for a player, split by the team the match was played for. */
export function minutesByTeam(db: Dataset, playerId: string): Partial<Record<TK, number>> {
  const out: Partial<Record<TK, number>> = {};
  for (const m of db.matches) {
    const a = m.appearances.find((x) => x.playerId === playerId);
    if (a) out[m.team] = (out[m.team] ?? 0) + a.minutes;
  }
  return out;
}

export interface Notification {
  id: string;
  title: string;
  detail: string;
  href: string;
  due: string;
  count: number;
}

const GROUP_TITLE: Record<ReminderType, (n: number) => string> = {
  sessionLog: (n) => `${n} sessions waiting for notes`,
  notLogged7d: (n) => `${n} players not logged this week`,
  wellnessDrop: (n) => `${n} wellness drops to check`,
  planReview: (n) => `${n} plan reviews due`,
  parentReport: (n) => `${n} parent report tasks`,
  complianceDue: (n) => `${n} compliance items need attention`,
  turning18: (n) => `${n} players turning 18 soon`,
  growthAlert: (n) => `${n} growth and load alerts to review`,
};
const GROUP_HREF: Partial<Record<ReminderType, string>> = {
  notLogged7d: "/log",
  wellnessDrop: "/health",
  growthAlert: "/health",
  complianceDue: "/compliance",
  turning18: "/compliance",
};

/**
 * The bell: at most 5 items per role, built from that role's reminder queue.
 * Similar reminders are grouped ("4 players not logged this week" is one item).
 */
export function notificationsFor(db: Dataset, role: RoleKey, settings: Record<ReminderType, boolean>, teamLock: TeamKey | null): Notification[] {
  const queue = remindersFor(db, role, settings, teamLock).filter((r) => !r.done);
  const groups = new Map<ReminderType, Reminder[]>();
  for (const r of queue) groups.set(r.type, [...(groups.get(r.type) ?? []), r]);
  const out: Notification[] = [];
  for (const [type, items] of groups) {
    const first = [...items].sort((a, b) => (a.due < b.due ? -1 : 1))[0];
    if (items.length === 1) out.push({ id: `n-${type}`, title: first.title, detail: first.detail, href: first.href, due: first.due, count: 1 });
    else
      out.push({
        id: `n-${type}`,
        title: GROUP_TITLE[type](items.length),
        detail: items.slice(0, 2).map((i) => i.title).join(". ") + (items.length > 2 ? `, and ${items.length - 2} more.` : "."),
        href: GROUP_HREF[type] ?? "/reminders",
        due: first.due,
        count: items.length,
      });
  }
  return out.sort((a, b) => (a.due < b.due ? -1 : 1)).slice(0, 5);
}
