import { addDays, isoIn, toIso } from "@/lib/dates";
import { makeRng } from "@/lib/rng";
import { HERO_ID } from "./hero";
import { SEED_PRINCIPLES } from "./principles";
import { STAFF } from "./staff";
import {
  POSITIONS,
  TEAMS,
  type AcademicRecord,
  type Attendance,
  type Clip,
  type CollegePathway,
  type Match,
  type MatchAppearance,
  type Player,
  type Position,
  type PromotionCandidate,
  type Session,
  type TeamKey,
  type WelfareCheckin,
} from "./types";

export const OPPONENTS = [
  "Queen City Academy",
  "Music City SC Academy",
  "Gulf Coast FC Academy",
  "Triangle United",
  "Low Country SC",
  "Bluegrass FC Academy",
  "Magic City FC Academy",
  "River City SC",
];

const XI_QUOTA: Partial<Record<Position, number>> = { GK: 1, CB: 2, LB: 1, RB: 1, CDM: 1, CM: 2, LW: 1, RW: 1, ST: 1 };

/* ---------------- Matches ---------------- */

/** One match every Saturday for the last 8 weeks, per team. */
export function buildMatches(today: Date, players: Player[], clips: Clip[]): Match[] {
  const out: Match[] = [];
  const daysSinceSat = (today.getDay() + 1) % 7 || 7; // most recent Saturday strictly before today
  for (const team of TEAMS) {
    const own = players.filter((p) => p.team === team);
    if (own.length === 0) continue;
    const guests = players.filter((p) => p.playingUpTo === team);
    const teamClips = clips.filter((c) => c.team === team);
    for (let w = 7; w >= 0; w--) {
      const date = isoIn(-daysSinceSat - 7 * w, today);
      const rng = makeRng(`match-${team}-${w}`);
      const recent = w <= 1;
      // Injured players miss the two most recent matches. Older matches show them playing.
      const availableNow = (p: Player) => !(recent && p.status === "injured");
      const quota: Partial<Record<Position, number>> = { ...XI_QUOTA };
      const starters: Player[] = [];
      const rest: Player[] = [];
      // Rotate second choices in now and then so minutes are spread realistically.
      const ordered = POSITIONS.flatMap((pos) => {
        const list = own.filter((p) => p.position === pos && availableNow(p));
        if (list.length > 1 && !list[0].hero && rng.chance(0.22)) [list[0], list[1]] = [list[1], list[0]];
        return list;
      });
      for (const p of ordered) {
        if ((quota[p.position] ?? 0) > 0) {
          quota[p.position] = (quota[p.position] ?? 0) - 1;
          starters.push(p);
        } else rest.push(p);
      }
      const subs = rng.shuffle([...rest.filter((p) => p.position !== "GK"), ...guests.filter(availableNow)]).slice(0, 5);
      const scoreFor = rng.pick([0, 1, 1, 2, 2, 2, 3, 3, 4]);
      const scoreAgainst = rng.pick([0, 0, 1, 1, 1, 2, 2, 3]);
      const apps: MatchAppearance[] = [];
      const outfield = starters.filter((p) => p.position !== "GK");
      const subbedOff = rng.shuffle(outfield.filter((p) => !p.hero)).slice(0, subs.length);
      subs.forEach((s, i) => {
        const off = subbedOff[i];
        const minute = rng.pick([46, 55, 60, 65, 70, 75]);
        if (off) apps.push({ playerId: off.id, started: true, minutes: minute, goals: 0, assists: 0, rating: rng.pick([3, 3, 4, 4]) });
        apps.push({ playerId: s.id, started: false, minutes: off ? 90 - minute : 20, goals: 0, assists: 0, rating: rng.pick([3, 3, 4]) });
      });
      for (const p of starters) {
        if (apps.some((a) => a.playerId === p.id)) continue;
        apps.push({ playerId: p.id, started: true, minutes: 90, goals: 0, assists: 0, rating: p.hero ? (w % 3 === 0 ? 5 : 4) : rng.pick([3, 3, 4, 4, 4, 5]) });
      }
      const attackers = apps.filter((a) => {
        const pl = players.find((p) => p.id === a.playerId)!;
        return pl.line === "ATT" || pl.line === "MID";
      });
      for (let g = 0; g < scoreFor && attackers.length; g++) {
        const scorer = rng.pick(attackers);
        scorer.goals += 1;
        scorer.rating = Math.min(5, scorer.rating + 1);
        const assist = rng.pick(attackers);
        if (assist !== scorer && rng.chance(0.7)) assist.assists += 1;
      }
      const notes = ["Controlled the tempo in the second half.", "Won his duels and kept it simple.", "Bright off the bench, changed the game.", "Solid shift, good habits without the ball."];
      rng.shuffle(apps)
        .slice(0, 3)
        .forEach((a, i) => (a.note = notes[(i + w) % notes.length]));
      const order = new Map(players.map((p, i) => [p.id, i]));
      apps.sort((a, b) => Number(b.started) - Number(a.started) || (order.get(a.playerId) ?? 0) - (order.get(b.playerId) ?? 0));
      out.push({
        id: `m-${team}-${date}`,
        team,
        date,
        opponent: OPPONENTS[(TEAMS.indexOf(team) + w) % OPPONENTS.length],
        home: w % 2 === 0,
        scoreFor,
        scoreAgainst,
        competition: "MLS NEXT",
        clipIds: teamClips.length ? rng.shuffle(teamClips).slice(0, 2).map((c) => c.id) : [],
        appearances: apps,
      });
    }
  }
  return out.sort((a, b) => (a.date < b.date ? 1 : -1));
}

/* ---------------- Sessions ---------------- */

const PLAN: Record<number, { title: string; principleIds: string[] }> = {
  1: { title: "Build-up and playing through pressure", principleIds: ["p-buildup", "p-halfturn", "p-width"] },
  2: { title: "Pressing and defensive transition", principleIds: ["p-counterpress", "p-press", "p-recover"] },
  4: { title: "Final third and finishing", principleIds: ["p-final", "p-runs", "p-forward"] },
  5: { title: "Match preparation and set pieces", principleIds: ["p-setdef", "p-compact", "p-restdef"] },
};

/** Four weeks of past sessions and the next ten days, per team. */
export function buildSessions(today: Date, players: Player[], matches: Match[], trips: { team: TeamKey; date: string; venue: string; opponent: string; departTime: string }[]): Session[] {
  const out: Session[] = [];
  const time: Record<TeamKey, string> = { U13: "4:30 PM", U14: "4:30 PM", U15: "5:45 PM", U16: "5:45 PM", U18: "10:00 AM" };
  for (const team of TEAMS) {
    const size = players.filter((p) => p.team === team).length;
    if (size === 0) continue;
    const rng = makeRng(`sessions-${team}`);
    for (let d = -28; d <= 10; d++) {
      const date = addDays(today, d);
      const dow = date.getDay();
      const iso = toIso(date);
      const week = Math.floor((d + 28) / 7);
      const add = (type: Session["type"], title: string, location: string, durationMin: number, at = time[team], extra: Partial<Session> = {}) => {
        const past = d < 0;
        const expected = type === "training" || type === "match" ? Math.max(1, size - 2) : undefined;
        out.push({
          id: `ses-${team}-${iso}-${type}`,
          team,
          date: iso,
          time: at,
          type,
          title,
          location,
          durationMin,
          expected: past ? expected : undefined,
          logged: past && expected ? Math.max(0, expected - rng.pick([0, 0, 1, 2, 4, 6])) : undefined,
          ...extra,
        });
      };
      const plan = PLAN[dow];
      if (plan) {
        const principleId = plan.principleIds[week % plan.principleIds.length];
        const principle = SEED_PRINCIPLES.find((p) => p.id === principleId)!;
        add("training", `Training: ${plan.title.toLowerCase()}`, `Training Ground, Field ${dow === 5 ? 1 : 2}`, 90, time[team], {
          theme: principle.statement,
          principleId,
          drills: ["Activation and rondo warm-up", ...principle.drills, "Conditioned game to finish"],
        });
      }
      if (dow === 2) add("gym", "Gym: strength block", "Performance Center", 45, "7:15 PM");
      if (dow === 3) {
        add("studyHall", "Study hall", "Academy classroom", 60, "4:00 PM");
        add("recovery", "Recovery and individual sessions", "Training Ground, Field 4", 60);
      }
      const trip = trips.find((t) => t.team === team && t.date === iso);
      if (trip) add("travel", `Travel day: ${trip.venue}`, `Away to ${trip.opponent}`, 480, trip.departTime);
      if (dow === 6) {
        const match = matches.find((m) => m.team === team && m.date === iso);
        const opponent = match?.opponent ?? trip?.opponent ?? OPPONENTS[(TEAMS.indexOf(team) + Math.abs(d)) % OPPONENTS.length];
        const home = match ? match.home : !trip && d % 2 === 0;
        add("match", `Match vs ${opponent}`, home ? "Training Ground, Field 1" : trip ? trip.venue : "Away", 90, "11:00 AM", { matchId: match?.id });
      }
    }
  }
  return out;
}

/* ---------------- Attendance ---------------- */

export function buildAttendance(players: Player[], sessions: Session[], todayIso: string): Attendance {
  const out: Attendance = {};
  for (const s of sessions) {
    if (s.date >= todayIso || (s.type !== "training" && s.type !== "match" && s.type !== "gym")) continue;
    const rng = makeRng(`att-${s.id}`);
    const squad = players.filter((p) => p.team === s.team && p.status !== "injured" && !p.hero);
    const marks: Record<string, "late" | "excused" | "unexcused"> = {};
    const n = rng.pick([0, 0, 1, 1, 2, 3]);
    rng.shuffle(squad)
      .slice(0, n)
      .forEach((p) => (marks[p.id] = rng.pick(["late", "late", "excused", "excused", "excused", "unexcused"] as const)));
    if (Object.keys(marks).length) out[s.id] = marks;
  }
  // Marcus: attended 14 of 16 sessions, two excused absences for school.
  const heroSessions = sessions.filter((s) => s.team === "U15" && s.date < todayIso && s.type === "training").sort((a, b) => (a.date < b.date ? -1 : 1));
  [heroSessions[2], heroSessions[9]].forEach((s) => {
    if (s && players.some((p) => p.id === HERO_ID && p.hero)) out[s.id] = { ...(out[s.id] ?? {}), [HERO_ID]: "excused" };
  });
  return out;
}

/* ---------------- Progression ---------------- */

const COLLEGES = ["Clemson", "Wake Forest", "North Carolina", "Georgia State", "Georgia Southern", "Mercer", "Furman", "Emory", "Duke", "South Carolina", "UAB", "Charlotte"];

export function buildProgression(today: Date, players: Player[], academics: AcademicRecord[]) {
  const promotions: PromotionCandidate[] = [];
  const headCoach = (team: TeamKey) => STAFF.find((s) => s.role === "headCoach" && s.team === team && !s.sample)!.name;
  const next: Record<TeamKey, string> = { U13: "U14", U14: "U15", U15: "U16", U16: "U18", U18: "Atlanta United 2" };
  const notes = [
    "Consistent performer for two blocks. Ready to train with the older group twice a week.",
    "Dominant in his age group. Needs a bigger challenge to keep developing.",
    "Strong minutes and coach ratings this season. Review with the staff group.",
    "Physically ready and tactically mature for the next level.",
  ];
  for (const team of TEAMS) {
    const rng = makeRng(`promo-${team}`);
    const pool = players.filter((p) => p.team === team && p.status === "available" && !p.growthPhase && !p.hero);
    const picks = [...players.filter((p) => p.team === team && p.playingUpTo), ...rng.shuffle(pool)].slice(0, team === "U18" ? 3 : 2);
    picks.forEach((p, i) =>
      promotions.push({
        id: `promo-${p.id}`,
        playerId: p.id,
        toStage: next[team],
        recommendedBy: i === 0 ? headCoach(team) : rng.pick([headCoach(team), "Javier Perez", "Zack Schultze"].filter((n) => n !== "Zack Schultze" || p.position === "GK")),
        reviewDate: isoIn(rng.int(6, 40), today),
        note: p.playingUpTo ? `Already training and playing with the ${p.playingUpTo}s. Decide on a full move at the review.` : notes[(i + TEAMS.indexOf(team)) % notes.length],
      }),
    );
  }

  const collegePathways: CollegePathway[] = players
    .filter((p) => p.team === "U16" || p.team === "U18")
    .map((p) => {
      const rng = makeRng(`college-${p.id}`);
      const n = p.team === "U18" ? rng.int(2, 3) : rng.int(1, 2);
      const needs = academics.find((a) => a.playerId === p.id)?.status === "needsSupport";
      return {
        playerId: p.id,
        targetSchools: rng
          .shuffle(COLLEGES)
          .slice(0, n)
          .map((name, i) => ({ name, interest: p.team === "U18" ? (i === 0 && !needs ? "High" : rng.pick(["Medium", "Early"] as const)) : rng.pick(["Medium", "Early", "Early"] as const) })),
        contactsLogged: p.team === "U18" ? rng.int(1, 6) : rng.int(0, 2),
      };
    });
  return { promotions, collegePathways };
}

/* ---------------- Welfare ---------------- */

const WELFARE_NOTES = [
  "Settled and positive. Enjoying training and getting on well with the group.",
  "Balancing school and football well this month.",
  "Routine check-in. Nothing to follow up.",
  "Feeling good about his role in the team.",
  "Talked through match-day routines. Has a plan he likes.",
  "Adjusting well to the travel schedule.",
];
const WELFARE_FOLLOW = [
  "Busy stretch at school. Agreed to check in again after exams.",
  "Still getting used to the step up in training tempo. Short follow-up planned.",
  "Away from home more often with travel. Follow-up scheduled to see how he is finding it.",
];

export function buildWelfare(today: Date, players: Player[]): WelfareCheckin[] {
  const lazaro = STAFF.find((s) => s.id === "s-lazaro")!;
  const lathan = STAFF.find((s) => s.id === "s-lathan")!;
  const out: WelfareCheckin[] = [];
  for (const p of players) {
    const rng = makeRng(`welfare-${p.id}`);
    const follow = !p.hero && rng.chance(0.12);
    const n = p.hero ? 2 : rng.int(1, 2);
    for (let i = 0; i < n; i++) {
      const author = p.hero ? (i === 0 ? lazaro : lathan) : rng.chance(0.6) ? lazaro : lathan;
      const latest = i === 0;
      out.push({
        id: `wf-${p.id}-${i}`,
        playerId: p.id,
        date: isoIn(-(p.hero ? 8 + i * 30 : rng.int(3, 20) + i * 28), today),
        score: p.hero ? 4 : latest && follow ? 3 : rng.pick([4, 4, 4, 5, 5]),
        note: p.hero
          ? i === 0
            ? "Settling in well after moving up to U15. Happy with his role in the team."
            : "Start of season check-in. Looking forward to the new age group."
          : latest && follow
            ? rng.pick(WELFARE_FOLLOW)
            : rng.pick(WELFARE_NOTES),
        followUp: latest && follow ? isoIn(rng.int(4, 18), today) : undefined,
        authorId: author.id,
        authorName: author.name,
      });
    }
  }
  return out.sort((a, b) => (a.date < b.date ? 1 : -1));
}
