import type { Dataset, Player, RoleKey } from "@/data/types";
import { fmtDate, isoIn } from "@/lib/dates";
import { can, canOpen, playersForRole, ROLE_BY_KEY } from "@/lib/permissions";
import { STATUS_LABEL } from "@/lib/selectors";

/**
 * "Ask Pathway": canned questions with answers computed from the seeded data.
 * There is no AI call here. Every answer is a plain function of the dataset and the current role.
 */

export interface AskAnswer {
  sentence: string;
  columns: string[];
  rows: { cells: string[]; href?: string }[];
  /** Optional link to the page with the full picture */
  more?: { label: string; href: string };
}

export interface AskQuestion {
  id: string;
  question: string;
  /** Each group must be matched by at least one word for free-typed text to map to this question. */
  keywords: string[][];
}

export const ASK_QUESTIONS: AskQuestion[] = [
  { id: "notes", question: "Which U15 players haven't had a note in 2 weeks?", keywords: [["note", "notes", "logged", "observation"], ["u15", "2 weeks", "two weeks", "haven't", "havent", "without", "no "]] },
  { id: "leftback", question: "Who's thin at left back across U16 and U18?", keywords: [["left back", "left-back", "lb", "thin", "depth"]] },
  { id: "growth", question: "Which players are in a growth phase right now?", keywords: [["growth", "growing", "grew"]] },
  { id: "consent", question: "Who is missing travel consent for this weekend?", keywords: [["consent"]] },
  { id: "transition", question: "Show me every observation about defending in transition this month.", keywords: [["transition", "counter-press", "counterpress"]] },
  { id: "academics", question: "Which players need academic support before the next trip?", keywords: [["academic", "school", "grades", "support", "study"]] },
];

export const ASK_FALLBACK = "In the full version, Pathway answers questions about your academy data. Try one of these:";

export function matchQuestion(text: string): string | null {
  const t = text.trim().toLowerCase();
  if (t.length < 3) return null;
  const exact = ASK_QUESTIONS.find((q) => q.question.toLowerCase() === t);
  if (exact) return exact.id;
  const hit = ASK_QUESTIONS.find((q) => q.keywords.every((group) => group.some((k) => t.includes(k))));
  return hit?.id ?? null;
}

const NO_PLAYER_ROLES: RoleKey[] = ["scout", "parent", "player"];

function notAvailable(role: RoleKey, what: string): AskAnswer {
  return {
    sentence: `${what} is not available for the ${ROLE_BY_KEY[role].label} role. Use View as to switch role and ask again.`,
    columns: [],
    rows: [],
  };
}

export function answerQuestion(id: string, db: Dataset, role: RoleKey): AskAnswer {
  if (NO_PLAYER_ROLES.includes(role)) return notAvailable(role, "Squad data");
  const scope = playersForRole(role, db);
  const inScope = new Set(scope.map((p) => p.id));
  const link = (p: Player) => (canOpen(role, `/players/${p.id}`, db) ? `/players/${p.id}` : undefined);
  const scopeNote = scope.length < db.players.length ? ` Showing only players in your view as ${ROLE_BY_KEY[role].label}.` : "";

  switch (id) {
    case "notes": {
      if (!can(role, "viewFullProfile") && !can(role, "addObservation")) return notAvailable(role, "Coaching notes");
      const rows = scope.filter((p) => p.team === "U15" && p.lastLoggedDaysAgo >= 14).sort((a, b) => b.lastLoggedDaysAgo - a.lastLoggedDaysAgo);
      return {
        sentence: rows.length
          ? `${rows.length} U15 ${rows.length === 1 ? "player has" : "players have"} gone 14 days or more without a note.${scopeNote}`
          : `Every U15 player in your view has a note in the last 2 weeks. Nice work.${scopeNote}`,
        columns: ["Player", "Position", "Last note"],
        rows: rows.map((p) => ({ cells: [p.name, p.position, `${p.lastLoggedDaysAgo} days ago`], href: link(p) })),
        more: can(role, "addObservation") ? { label: "Record a voice note", href: "/log" } : undefined,
      };
    }
    case "leftback": {
      const teams = ["U16", "U18"] as const;
      const rows: AskAnswer["rows"] = [];
      const summary: string[] = [];
      for (const team of teams) {
        const lbs = db.depth[team].byPosition.LB.map((pid) => db.players.find((p) => p.id === pid)).filter((p): p is Player => !!p && inScope.has(p.id));
        const fit = lbs.filter((p) => p.status === "available").length;
        if (lbs.length) summary.push(`${team} has ${lbs.length} left ${lbs.length === 1 ? "back" : "backs"}, ${fit} fully available`);
        lbs.forEach((p, i) =>
          rows.push({ cells: [team, `${i + 1}. ${p.name}`, p.status === "capped" && p.minutesCap ? `Capped ${p.minutesCap} min` : STATUS_LABEL[p.status]], href: link(p) }),
        );
      }
      return {
        sentence: rows.length ? `${summary.join(". ")}.${scopeNote}` : `No U16 or U18 left backs are in your view as ${ROLE_BY_KEY[role].label}.`,
        columns: ["Team", "Depth order", "Availability"],
        rows,
        more: canOpen(role, "/depth-chart", db) ? { label: "Open the depth chart", href: "/depth-chart" } : undefined,
      };
    }
    case "growth": {
      const rows = scope.filter((p) => p.growthPhase).sort((a, b) => b.growthRateCmPerMonth - a.growthRateCmPerMonth);
      const detail = can(role, "viewMedicalDetail");
      return {
        sentence: rows.length
          ? `${rows.length} ${rows.length === 1 ? "player is" : "players are"} in a growth phase with reduced load.${scopeNote}`
          : `No players in your view are in a growth phase right now.${scopeNote}`,
        columns: detail ? ["Player", "Team", "Growth rate", "Status"] : ["Player", "Team", "Status"],
        rows: rows.map((p) => {
          const status = p.status === "capped" && p.minutesCap ? `Capped ${p.minutesCap} min` : STATUS_LABEL[p.status];
          return { cells: detail ? [p.name, p.team, `${p.growthRateCmPerMonth.toFixed(2)} cm per month`, status] : [p.name, p.team, status], href: link(p) };
        }),
        more: canOpen(role, "/health", db) ? { label: "Open Health and load", href: "/health" } : undefined,
      };
    }
    case "consent": {
      if (!can(role, "viewComplianceDetail") && !can(role, "manageTravel")) return notAvailable(role, "Travel consent");
      const trip = db.trips[0];
      if (!trip) return { sentence: "No trips are planned, so no travel consent is outstanding.", columns: [], rows: [], more: { label: "Open Travel", href: "/travel" } };
      const traveling = trip.roster.filter((e) => e.role === "starter" || e.role === "sub").map((e) => e.playerId);
      const rows = traveling
        .filter((pid) => inScope.has(pid) && db.complianceItems.some((c) => c.subjectId === pid && c.requirementId === "pa-travel" && c.status === "overdue"))
        .map((pid) => db.players.find((p) => p.id === pid)!)
        .filter(Boolean);
      const label = `${trip.team} trip to ${trip.venue} on ${fmtDate(trip.date, { weekday: "long", month: "short", day: "numeric" })}`;
      return {
        sentence: rows.length
          ? `${rows.length} traveling ${rows.length === 1 ? "player is" : "players are"} missing travel and medical consent for the ${label}. The roster cannot be finalized until it is on file.${scopeNote}`
          : `All traveling players in your view have consent on file for the ${label}.${scopeNote}`,
        columns: ["Player", "Guardian", "Trip role"],
        rows: rows.map((p) => ({ cells: [p.name, p.guardianName, trip.roster.find((e) => e.playerId === p.id)?.role === "starter" ? "Starter" : "Sub"], href: link(p) })),
        more: { label: "Open the travel roster", href: "/travel" },
      };
    }
    case "transition": {
      if (!can(role, "viewFullProfile")) return notAvailable(role, "Coaching observations");
      const from = isoIn(-30);
      const rows = db.observations.filter((o) => o.principleId === "p-counterpress" && o.date >= from && inScope.has(o.playerId));
      const shown = rows.slice(0, 8);
      return {
        sentence: rows.length
          ? `${rows.length} ${rows.length === 1 ? "observation references" : "observations reference"} Defending in transition in the last 30 days.${rows.length > shown.length ? ` Showing the latest ${shown.length}.` : ""}${scopeNote}`
          : `No observations reference Defending in transition in the last 30 days.${scopeNote}`,
        columns: ["Player", "Date", "Author", "Note"],
        rows: shown.map((o) => {
          const p = db.players.find((x) => x.id === o.playerId)!;
          return { cells: [`${p.name} (${p.team})`, fmtDate(o.date), o.authorName, o.text], href: link(p) };
        }),
        more: canOpen(role, "/methodology", db) ? { label: "Open the principle", href: "/methodology?principle=p-counterpress" } : undefined,
      };
    }
    case "academics": {
      if (!can(role, "viewAcademicStatus") && !can(role, "viewGrades")) return notAvailable(role, "Academic status");
      const trip = db.trips[0];
      const grades = can(role, "viewGrades");
      const traveling = trip ? new Set(trip.roster.filter((e) => e.role === "starter" || e.role === "sub").map((e) => e.playerId)) : new Set<string>();
      const needs = (p: Player) => db.academics.find((a) => a.playerId === p.id)?.status === "needsSupport";
      let rows = scope.filter((p) => traveling.has(p.id) && needs(p));
      let who = trip ? `traveling with the ${trip.team}s to ${trip.venue}` : "";
      if (!rows.length && trip) {
        rows = scope.filter((p) => p.team === trip.team && needs(p));
        who = `in the ${trip.team} squad`;
      }
      if (!trip) rows = scope.filter(needs);
      return {
        sentence: rows.length
          ? `${rows.length} ${rows.length === 1 ? "player" : "players"} ${who ? `${who} ` : ""}${rows.length === 1 ? "needs" : "need"} academic support${trip ? ` before the trip on ${fmtDate(trip.date)}` : ""}.${scopeNote}`
          : `No players ${who || "in your view"} need academic support right now.${scopeNote}`,
        columns: grades ? ["Player", "School", "Missing work", "Support plan"] : ["Player", "Team", "Status"],
        rows: rows.map((p) => {
          const a = db.academics.find((x) => x.playerId === p.id)!;
          return {
            cells: grades ? [p.name, p.school, `${a.missingAssignments} assignments`, a.supportPlan ?? "No plan yet"] : [p.name, p.team, "Needs support"],
            href: link(p),
          };
        }),
        more: canOpen(role, "/academics", db) ? { label: "Open Academics", href: "/academics" } : undefined,
      };
    }
    default:
      return { sentence: ASK_FALLBACK, columns: [], rows: [] };
  }
}
