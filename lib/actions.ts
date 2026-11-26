import { HERO_CAP_MINUTES, HERO_ID, HERO_VOICE_NOTE } from "@/data/hero";
import { principleFor } from "@/data/principles";
import type { Corner, Dataset, Observation } from "@/data/types";
import { isoIn } from "./dates";

/**
 * Shared demo actions. Pages and the guided tour call the same functions,
 * so a step taken in the tour shows up everywhere afterwards.
 */

export interface NoteCard {
  playerId: string;
  text: string;
  corner: Corner;
  sentiment: "positive" | "focus";
  principleId?: string;
}

/** The two observations extracted from the hero voice note. */
export function heroNoteCards(): NoteCard[] {
  return [
    { playerId: HERO_ID, text: "Brave on the ball today. Wanted it under pressure and played forward.", corner: "psychological", sentiment: "positive" },
    {
      playerId: HERO_ID,
      text: "Still drifting central when we lose it. Hold his lane in defensive transition.",
      corner: "tactical",
      sentiment: "focus",
      principleId: "p-counterpress",
    },
  ];
}

export const heroTranscript = HERO_VOICE_NOTE;

export function hasHeroVoiceNote(db: Dataset): boolean {
  return db.observations.some((o) => o.playerId === HERO_ID && o.source === "voice" && o.date === db.generatedFor);
}

/** Save voice note cards to player timelines. Used by /log and by the tour. */
export function saveNoteCards(db: Dataset, cards: NoteCard[], author: { id: string; name: string; role: string }): Dataset {
  const stamp = db.observations.length;
  const added: Observation[] = cards.map((c, i) => ({
    id: `obs-voice-${stamp}-${i}`,
    playerId: c.playerId,
    authorId: author.id,
    authorName: author.name,
    authorRole: author.role,
    corner: c.corner,
    source: "voice",
    sentiment: c.sentiment,
    text: c.text,
    date: isoIn(0),
    principleId: c.principleId ?? principleFor(c.text),
  }));
  const ids = new Set(cards.map((c) => c.playerId));
  return {
    ...db,
    observations: [...added, ...db.observations],
    players: db.players.map((p) => (ids.has(p.id) ? { ...p, lastLoggedDaysAgo: 0 } : p)),
    reminders: db.reminders.map((r) => (r.type === "notLogged7d" && r.playerId && ids.has(r.playerId) ? { ...r, done: true } : r)),
  };
}

export function saveHeroNote(db: Dataset): Dataset {
  if (hasHeroVoiceNote(db)) return db;
  const hero = db.players.find((p) => p.id === HERO_ID && p.hero);
  if (!hero) return db;
  const coach = db.staff.find((s) => s.id === "s-covino")!;
  return saveNoteCards(db, heroNoteCards(), { id: coach.id, name: coach.name, role: coach.title });
}

/**
 * Approve a prevention alert. When the alert carries a minutes cap, the player becomes
 * "capped" (orange badge on the depth chart), load is marked reduced and a load limit
 * is added to the staff board.
 */
export function approveAlert(db: Dataset, alertId: string, approver?: { id: string; name: string }): Dataset {
  const alert = db.alerts.find((a) => a.id === alertId);
  if (!alert || alert.status !== "open") return db;
  const by = approver ?? { id: "s-miller", name: "Ashton Miller" };
  let next: Dataset = {
    ...db,
    alerts: db.alerts.map((a) => (a.id === alertId ? { ...a, status: "approved" } : a)),
    reminders: db.reminders.map((r) => (r.type === "growthAlert" && r.playerId === alert.playerId ? { ...r, done: true } : r)),
  };
  if (alert.capMinutes) {
    const cap = alert.capMinutes;
    next = {
      ...next,
      players: next.players.map((p) =>
        p.id === alert.playerId && p.status !== "injured"
          ? { ...p, status: "capped", minutesCap: cap, load: p.load.map((w, i) => (i === p.load.length - 1 ? { ...w, reduced: true } : w)) }
          : p,
      ),
      trainingItems: [
        ...next.trainingItems,
        {
          id: `ti-cap-${alert.playerId}-${next.trainingItems.length}`,
          playerId: alert.playerId,
          raisedById: by.id,
          raisedByName: by.name,
          role: "performance",
          corner: "physical",
          priority: "high",
          note: `Minutes cap: maximum ${cap} match minutes this weekend. Approved from the growth alert.`,
          constraint: true,
          approved: false,
        },
      ],
    };
  }
  return next;
}

export function approveHeroAlert(db: Dataset): Dataset {
  const alert = db.alerts.find((a) => a.playerId === HERO_ID && a.capMinutes === HERO_CAP_MINUTES && a.status === "open");
  return alert ? approveAlert(db, alert.id) : db;
}

export function approveWeeklyList(db: Dataset, playerId: string): Dataset {
  return db.approvedWeeklyLists.includes(playerId) ? db : { ...db, approvedWeeklyLists: [...db.approvedWeeklyLists, playerId] };
}
