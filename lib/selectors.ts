import type { ComplianceItem, Dataset, Player, Reminder, ReminderType, RoleKey, TeamKey } from "@/data/types";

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
