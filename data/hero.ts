import { addDays, isoIn } from "@/lib/dates";
import { STAFF_BY_ID } from "./staff";
import type { AcademicRecord, FocusArea, Observation, ParentReport, Player, PreventionAlert, TrainingItem } from "./types";

/**
 * Marcus Reed is the fictional hero player of the demo storyline.
 * Everything about him is fixed here (not random) so his story is identical on every page.
 */
export const HERO_NAME = "Marcus Reed";
export const HERO_TEAM = "U15" as const;
export const HERO_NUMBER = 6;
/** Index of the first CDM in the U15 seed order, so he is the first-choice DM on the depth chart. */
export const HERO_SEED_INDEX = 11;
export const HERO_ID = "u15-12";
export const HERO_CAP_MINUTES = 60;

export const HERO_VOICE_NOTE = "Marcus was brave on the ball today, still drifting central when we lose it.";

const COVINO = STAFF_BY_ID["s-covino"];
const MCILROY = STAFF_BY_ID["s-mcilroy"];
const MILLER = STAFF_BY_ID["s-miller"];
const IDP = STAFF_BY_ID["s-sample-idp"];
const PEREZ = STAFF_BY_ID["s-perez"];

/** Name of the month of the next review block, about six weeks out. */
export function reviewBlockMonth(today: Date): string {
  return addDays(today, 45).toLocaleDateString("en-US", { month: "long" });
}

export function applyHeroIdentity(p: Player, today: Date) {
  const seasonEndYear = today.getMonth() >= 6 ? today.getFullYear() + 1 : today.getFullYear();
  p.hero = true;
  p.foot = "Right";
  p.birthDate = `${seasonEndYear - 15}-11-09`;
  p.birthQuarter = 4;
  p.school = "Atlanta International School";
  p.schoolSource = "ais";
  p.grade = 9;
  p.guardianName = "Danielle Reed";
  p.guardianEmail = "danielle.reed@example.com";
  p.idpAssigned = true;
  p.lastLoggedDaysAgo = 3;
  p.planUpdatedDaysAgo = 6;
  p.status = "modified";
  p.growthPhase = true;
  p.growthRateCmPerMonth = 1.4;
  p.playingUpTo = undefined;
  p.minutesCap = undefined;
}

export function applyHeroBody(p: Player, today: Date) {
  // Grew about 2 cm in the last 6 weeks.
  const heights = [163.2, 163.5, 163.8, 164.1, 164.5, 165.0, 166.0, 167.4];
  const weights = [51.2, 51.5, 51.7, 52.0, 52.4, 52.9, 53.6, 54.3];
  p.measures = heights.map((h, m) => ({ date: isoIn(-30 * (7 - m), today), heightCm: h, weightKg: weights[m] }));
  const dow = (today.getDay() + 6) % 7;
  // Sprint load spike last week.
  const minutes = [330, 340, 335, 345, 425, Math.round(300 * Math.min(1, (dow + 1) / 6))];
  p.load = minutes.map((min, i) => ({ weekOf: isoIn(-dow - 7 * (5 - i), today), minutes: min, reduced: false }));
  const sleep = [4, 4, 4, 3, 4, 3, 4];
  const sore = [2, 2, 3, 3, 3, 3, 3];
  const mood = [4, 4, 4, 4, 4, 4, 4];
  p.wellness = sleep.map((s, i) => ({ date: isoIn(i - 6, today), sleep: s, soreness: sore[i], mood: mood[i], energy: 4 - (i > 3 ? 1 : 0) }));
}

export function heroAlert(today: Date): PreventionAlert {
  return {
    id: `al-${HERO_ID}-growth`,
    playerId: HERO_ID,
    reason: "growthRate",
    severity: "high",
    capMinutes: HERO_CAP_MINUTES,
    detail: "Rapid growth plus a sprint load spike: grew 2 cm in 6 weeks and sprint distance last week was 24 percent above his 4 week average.",
    suggestion: `Cap match minutes at ${HERO_CAP_MINUTES} this weekend and reduce sprint load for 2 weeks. Re-measure at the next monthly check.`,
    date: isoIn(0, today),
    status: "open",
  };
}

export function heroFocusAreas(): FocusArea[] {
  const base = { playerId: HERO_ID, approved: true };
  return [
    {
      ...base,
      id: `fa-${HERO_ID}-0`,
      corner: "tactical",
      title: "Defending in transition",
      drill: "4v4 plus 3 transition game with a 5 second counter-press rule",
      ownerId: COVINO.id,
      ownerName: COVINO.name,
      progress: 45,
      principleId: "p-counterpress",
    },
    {
      ...base,
      id: `fa-${HERO_ID}-1`,
      corner: "technical",
      title: "Receiving on the half turn",
      drill: "Diamond passing with a scan call, receive back foot, 10 minutes",
      ownerId: IDP.id,
      ownerName: IDP.name,
      progress: 70,
      principleId: "p-halfturn",
    },
    {
      ...base,
      id: `fa-${HERO_ID}-2`,
      corner: "psychological",
      title: "Communication on the field",
      drill: "Organize the midfield unit in the 8v8 and set one talk goal per session",
      ownerId: MCILROY.id,
      ownerName: MCILROY.name,
      progress: 60,
    },
  ];
}

export function heroObservations(today: Date): Observation[] {
  const mk = (
    i: number,
    daysAgo: number,
    s: typeof COVINO,
    corner: Observation["corner"],
    source: Observation["source"],
    sentiment: Observation["sentiment"],
    text: string,
    principleId?: string,
  ): Observation => ({
    id: `obs-${HERO_ID}-${i}`,
    playerId: HERO_ID,
    authorId: s.id,
    authorName: s.name,
    authorRole: s.sample ? `${s.title} · Sample staff` : s.title,
    corner,
    source,
    sentiment,
    text,
    date: isoIn(-daysAgo, today),
    principleId,
  });
  return [
    mk(0, 3, MCILROY, "psychological", "session", "positive", "Communication improving. Talked the midfield through the press and kept it going after we conceded."),
    mk(1, 4, MILLER, "physical", "wellness", "focus", "Grew 2 cm in 6 weeks. Reduce sprint load and keep an eye on soreness scores this week."),
    mk(2, 6, IDP, "technical", "session", "positive", "Receiving on the half turn is much cleaner off his right side. Next step is the same picture off his left.", "p-halfturn"),
    mk(3, 9, COVINO, "tactical", "video", "focus", "Good work rate, but he steps toward the ball in defensive transition and leaves the lane behind him open. Clip tagged for review.", "p-counterpress"),
    mk(4, 12, PEREZ, "tactical", "session", "positive", `On track. Review at the ${reviewBlockMonth(today)} block.`),
    mk(5, 16, COVINO, "technical", "voice", "positive", "Wants the ball under pressure and plays forward when he can. Sets the tempo for the group.", "p-buildup"),
  ];
}

export function heroTrainingItems(today: Date): TrainingItem[] {
  const mk = (
    i: number,
    s: typeof COVINO,
    role: TrainingItem["role"],
    corner: TrainingItem["corner"],
    priority: TrainingItem["priority"],
    note: string,
    extra: Partial<TrainingItem> = {},
  ): TrainingItem => ({
    id: `ti-${HERO_ID}-${i}`,
    playerId: HERO_ID,
    raisedById: s.id,
    raisedByName: s.name,
    role,
    corner,
    priority,
    note,
    constraint: false,
    approved: false,
    ...extra,
  });
  return [
    mk(0, COVINO, "headCoach", "tactical", "high", "Defending in transition: hold his lane when we lose the ball instead of drifting central. Build it into the unit work on Tuesday and Thursday.", {
      principleId: "p-counterpress",
    }),
    mk(1, MCILROY, "assistantCoach", "psychological", "medium", "Communication improving. Keep giving him the midfield organizer role in small-sided games."),
    mk(2, MILLER, "performance", "physical", "high", "Grew 2 cm in 6 weeks. Reduce sprint load: no repeated sprint blocks and no plyometrics this week.", { constraint: true }),
    mk(3, IDP, "idp", "technical", "medium", "Receiving on the half turn. Individual session Wednesday: back foot, both sides, play forward.", { principleId: "p-halfturn" }),
    mk(4, PEREZ, "director", "tactical", "low", `On track. Review at the ${reviewBlockMonth(today)} block.`),
  ];
}

export function heroAcademics(): AcademicRecord {
  return {
    playerId: HERO_ID,
    gpaTrend: [3.5, 3.5, 3.6, 3.7],
    attendancePct: 98,
    missingAssignments: 0,
    missingOnTravelDays: 0,
    studyHallPct: 100,
    status: "onTrack",
    supportPlanApproved: false,
  };
}

export function heroReport(today: Date): ParentReport {
  return {
    playerId: HERO_ID,
    month: isoIn(-15, today),
    status: "sent",
    due: isoIn(-4, today),
    summary:
      "Marcus has had a strong month. He is brave on the ball, wants it under pressure and is talking more on the field. Marcus is in a growth phase right now, which is completely normal at his age, so his training load is lighter for a few weeks to keep him healthy. Over the next few weeks the main focus is his positioning in the moments right after we lose the ball.",
    coachName: COVINO.name,
  };
}
