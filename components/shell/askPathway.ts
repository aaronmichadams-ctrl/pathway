import { RTP_STAGES, TEAMS, type Dataset, type Player, type RoleKey, type TeamKey } from "@/data/types";
import { parseQuery } from "@/lib/askQuery";
import { fmtDate, isoIn } from "@/lib/dates";
import { can, canOpen, playersForRole, ROLE_BY_KEY } from "@/lib/permissions";
import { STATUS_LABEL } from "@/lib/selectors";

/**
 * "Ask Promesa": questions answered from the seeded data.
 * There is no AI call here. `lib/askQuery.ts` reads the answer type and the team, position and
 * player filters out of the question, and every answer is a plain function of the dataset,
 * the current role and those filters.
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
}

export const ASK_QUESTIONS: AskQuestion[] = [
  { id: "notes", question: "Which U15 players haven't had a note in 2 weeks?" },
  { id: "leftback", question: "Who's thin at left back across U16 and U18?" },
  { id: "growth", question: "Which players are in a growth phase right now?" },
  { id: "consent", question: "Who is missing travel consent for this weekend?" },
  { id: "transition", question: "Show me every observation about defending in transition this month." },
  { id: "academics", question: "Which players need academic support before the next trip?" },
];

export const ASK_FALLBACK = "In the full version, Promesa answers questions about your academy data. Try one of these:";

const NO_PLAYER_ROLES: RoleKey[] = ["scout", "parent", "player"];
const MAX_ROWS = 15;

function notAvailable(role: RoleKey, what: string, verb = "is"): AskAnswer {
  return {
    sentence: `${what} ${verb} not available for the ${ROLE_BY_KEY[role].label} role. Use View as to switch role and ask again.`,
    columns: [],
    rows: [],
  };
}

const list = (items: string[]) => (items.length <= 1 ? items.join("") : `${items.slice(0, -1).join(", ")} and ${items[items.length - 1]}`);
const days = (n: number) => (n === 0 ? "Today" : n === 1 ? "Yesterday" : `${n} days ago`);

/**
 * Answer a typed or suggested question. Returns null when the question is not one Promesa can answer in the demo.
 * `team` is the top bar team filter. It applies only when the question itself names no age group.
 */
export function answerQuery(text: string, db: Dataset, role: RoleKey, team: TeamKey | "All" = "All"): AskAnswer | null {
  const q = parseQuery(text, db.players);
  if (!q.intent) return null;
  if (NO_PLAYER_ROLES.includes(role)) return notAvailable(role, "Squad data");

  const roleLabel = ROLE_BY_KEY[role].label;
  const scope = playersForRole(role, db);
  const link = (p: Player) => (canOpen(role, `/players/${p.id}`, db) ? `/players/${p.id}` : undefined);
  const scopeNote = scope.length < db.players.length ? ` Showing only players in your view as ${roleLabel}.` : "";
  const empty = (sentence: string, more?: AskAnswer["more"]): AskAnswer => ({ sentence, columns: [], rows: [], more });

  /* ---------- filters ---------- */
  const teamNamed = q.teams.length > 0 || q.unknownTeams.length > 0;
  if (q.unknownTeams.length && !q.teams.length) {
    return empty(`There is no ${list(q.unknownTeams)} team in this academy, so there is nothing to show. The teams are ${list(TEAMS)}.`);
  }
  const teams: TeamKey[] | null = teamNamed ? q.teams : team !== "All" ? [team] : null;
  // A team named in the question means that age group's own players. The top bar filter also
  // includes players training up with that team, the same as every other page.
  const inTeam = (p: Player) => !teams || teams.includes(p.team) || (!teamNamed && !!p.playingUpTo && teams.includes(p.playingUpTo));
  const inPosition = (p: Player) => !q.positions.length || q.positions.includes(p.position);
  const named = db.players.filter((p) => q.playerIds.includes(p.id));
  const isNamed = (p: Player) => !named.length || q.playerIds.includes(p.id);
  const teamLabel = teams ? list(teams) : "";
  const unknownNote = q.unknownTeams.length ? ` There is no ${list(q.unknownTeams)} team in this academy.` : "";
  const group = (n: number) => [teamLabel, n === 1 ? (q.positionLabelSingular ?? "player") : (q.positionLabel ?? "players")].filter(Boolean).join(" ");
  const teamCell = (p: Player) => (p.playingUpTo ? `${p.team}, playing up with ${p.playingUpTo}` : p.team);

  const players = scope.filter((p) => inTeam(p) && inPosition(p) && isNamed(p));
  const tail = `${unknownNote}${scopeNote}`;

  // Nothing matches the filters at all: say so, and never widen back out to every player.
  const noMatch = (): string => {
    if (named.length) {
      const visible = named.filter((p) => scope.some((s) => s.id === p.id));
      if (!visible.length) return `${list(named.map((p) => p.name))} ${named.length === 1 ? "is" : "are"} not in your view as ${roleLabel}.`;
      const filterWords = [teamLabel, q.positionLabel].filter(Boolean).join(" ");
      return `${list(visible.map((p) => `${p.name} (${p.team} ${p.position})`))} ${visible.length === 1 ? "does" : "do"} not match ${filterWords || "that filter"}, so there is nothing to show.${unknownNote}`;
    }
    return `No ${group(2)} are in your view as ${roleLabel}, so there is nothing to show.${unknownNote}`;
  };

  /**
   * Summary line that always states the filter.
   * `yes` and `no` are [singular, plural] predicates, for example ["is in a growth phase", "are in a growth phase"].
   */
  const say = (rows: Player[], yes: [string, string], no: [string, string]): string => {
    if (named.length) {
      if (rows.length) return `${list(rows.map((p) => p.name))} ${rows.length === 1 ? yes[0] : yes[1]}.`;
      return `${list(players.map((p) => p.name))} ${players.length === 1 ? no[0] : no[1]}.`;
    }
    if (rows.length) return `${rows.length} ${group(rows.length)} ${rows.length === 1 ? yes[0] : yes[1]}.`;
    return `No ${group(2)} ${yes[1]}.`;
  };
  const capped = <T,>(rows: T[]) => ({ shown: rows.slice(0, MAX_ROWS), note: rows.length > MAX_ROWS ? ` Showing the first ${MAX_ROWS}.` : "" });
  const statusCell = (p: Player) => (p.status === "capped" && p.minutesCap ? `Capped ${p.minutesCap} min` : STATUS_LABEL[p.status]);

  /** The trip a question refers to: the next one for the named or selected team, otherwise the next trip. */
  const pickTrip = () => {
    const trip = teams ? db.trips.find((t) => teams.includes(t.team)) : db.trips[0];
    const next = db.trips[0];
    const missing = !trip
      ? next && teams
        ? `No ${teamLabel} trip is planned, so there is nothing to show. The next trip is the ${next.team} trip to ${next.venue} on ${fmtDate(next.date, { weekday: "long", month: "short", day: "numeric" })}.${unknownNote}`
        : "No trips are planned, so there is nothing to show."
      : null;
    return { trip, missing };
  };

  switch (q.intent) {
    case "notes": {
      if (!can(role, "viewFullProfile") && !can(role, "addObservation")) return notAvailable(role, "Coaching notes", "are");
      if (!players.length) return empty(noMatch());
      const window = q.windowDays ?? 14;
      // "This week" follows the rest of the app: a player is overdue after more than 7 days.
      const stale = (p: Player) => (window <= 7 ? p.lastLoggedDaysAgo > window : p.lastLoggedDaysAgo >= window);
      const gap = window <= 7 ? `more than ${window} days` : `${window} days or more`;
      const overdue = players.filter(stale).sort((a, b) => b.lastLoggedDaysAgo - a.lastLoggedDaysAgo);
      const rows = named.length ? [...players].sort((a, b) => b.lastLoggedDaysAgo - a.lastLoggedDaysAgo) : overdue;
      const { shown, note } = capped(rows);
      return {
        sentence:
          (overdue.length || named.length
            ? say(overdue, [`has gone ${gap} without a note`, `have gone ${gap} without a note`], [`has a note in the last ${window} days`, `have a note in the last ${window} days`])
            : `Every ${group(1)} in your view has a note in the last ${window} days. Nice work.`) +
          note +
          tail,
        columns: ["Player", "Team", "Position", "Last note"],
        rows: shown.map((p) => ({ cells: [p.name, teamCell(p), p.position, days(p.lastLoggedDaysAgo)], href: link(p) })),
        more: can(role, "addObservation") ? { label: "Record a voice note", href: "/log" } : undefined,
      };
    }

    case "depth": {
      const depthTeams = (teams ?? TEAMS).filter((t) => scope.some((p) => p.team === t || p.playingUpTo === t));
      const more = canOpen(role, "/depth-chart", db) ? { label: "Open the depth chart", href: "/depth-chart" } : undefined;
      if (!depthTeams.length) return empty(`No ${teamLabel} depth chart is in your view as ${roleLabel}, so there is nothing to show.${unknownNote}`, more);
      const inScope = new Set(scope.map((p) => p.id));
      const at = (t: TeamKey, positions: readonly string[]) =>
        positions.flatMap((pos) => db.depth[t].byPosition[pos as Player["position"]] ?? []).map((pid) => db.players.find((p) => p.id === pid)).filter((p): p is Player => !!p && inScope.has(p.id));
      if (q.positions.length) {
        const rows: AskAnswer["rows"] = [];
        const summary: string[] = [];
        for (const t of depthTeams) {
          const options = at(t, q.positions);
          const fit = options.filter((p) => p.status === "available").length;
          summary.push(`${t} has ${options.length === 0 ? "no" : options.length} ${options.length === 1 ? q.positionLabelSingular : q.positionLabel}${options.length ? `, ${fit} fully available` : ""}`);
          options.forEach((p, i) => rows.push({ cells: [t, `${i + 1}. ${p.name}`, q.positions.length > 1 ? p.position : "", statusCell(p)].filter((c) => c !== ""), href: link(p) }));
        }
        return {
          sentence: `${summary.join(". ")}.${tail}`,
          columns: q.positions.length > 1 ? ["Team", "Depth order", "Position", "Availability"] : ["Team", "Depth order", "Availability"],
          rows,
          more,
        };
      }
      // No position in the question: list every position with fewer than two fully available players.
      const thin: AskAnswer["rows"] = [];
      for (const t of depthTeams) {
        for (const pos of Object.keys(db.depth[t].byPosition)) {
          const options = at(t, [pos]);
          const fit = options.filter((p) => p.status === "available").length;
          if (fit < 2) thin.push({ cells: [t, pos, String(options.length), String(fit)] });
        }
      }
      const where = teamLabel ? `${teamLabel} ` : "";
      return {
        sentence: thin.length
          ? `${thin.length} ${where}${thin.length === 1 ? "position has" : "positions have"} fewer than two fully available players.${tail}`
          : `Every ${where}position has at least two fully available players.${tail}`,
        columns: ["Team", "Position", "Players", "Fully available"],
        rows: thin,
        more,
      };
    }

    case "growth": {
      if (!players.length) return empty(noMatch());
      const rows = players.filter((p) => p.growthPhase).sort((a, b) => b.growthRateCmPerMonth - a.growthRateCmPerMonth);
      const detail = can(role, "viewMedicalDetail");
      return {
        sentence:
          say(rows, ["is in a growth phase with reduced load", "are in a growth phase with reduced load"], ["is not in a growth phase right now", "are not in a growth phase right now"]) + tail,
        columns: detail ? ["Player", "Team", "Growth rate", "Status"] : ["Player", "Team", "Status"],
        rows: rows.map((p) => ({
          cells: detail ? [p.name, teamCell(p), `${p.growthRateCmPerMonth.toFixed(2)} cm per month`, statusCell(p)] : [p.name, teamCell(p), statusCell(p)],
          href: link(p),
        })),
        more: canOpen(role, "/health", db) ? { label: "Open Health and load", href: "/health" } : undefined,
      };
    }

    case "injuries": {
      if (!players.length) return empty(noMatch());
      const detail = can(role, "viewMedicalDetail");
      const rows = players
        .map((p) => ({ p, injury: db.injuries.find((i) => i.playerId === p.id && i.active) }))
        .filter((x) => x.injury || x.p.status === "injured")
        .sort((a, b) => ((a.injury?.estimatedReturn ?? "") < (b.injury?.estimatedReturn ?? "") ? -1 : 1));
      return {
        sentence: say(rows.map((x) => x.p), ["is injured right now", "are injured right now"], ["is not injured right now", "are not injured right now"]) + tail,
        columns: detail ? ["Player", "Team", "Injury", "Stage", "Expected back"] : ["Player", "Team", "Status"],
        rows: rows.map(({ p, injury }) => ({
          cells: detail
            ? [p.name, teamCell(p), injury ? injury.bodyArea : "Injured", injury ? RTP_STAGES[injury.stage] : "Rehab", injury ? fmtDate(injury.estimatedReturn) : "To be confirmed"]
            : [p.name, teamCell(p), "Injured"],
          href: link(p),
        })),
        more: canOpen(role, "/health", db) ? { label: "Open Health and load", href: "/health" } : undefined,
      };
    }

    case "consent": {
      if (!can(role, "viewComplianceDetail") && !can(role, "manageTravel")) return notAvailable(role, "Travel consent");
      const more = canOpen(role, "/travel", db) ? { label: "Open the travel roster", href: "/travel" } : undefined;
      const { trip, missing } = pickTrip();
      if (!trip) return empty(missing!, more);
      const inScope = new Set(scope.filter((p) => inPosition(p) && isNamed(p)).map((p) => p.id));
      const traveling = trip.roster.filter((e) => (e.role === "starter" || e.role === "sub") && inScope.has(e.playerId));
      const rows = traveling
        .filter((e) => db.complianceItems.some((c) => c.subjectId === e.playerId && c.requirementId === "pa-travel" && c.status === "overdue"))
        .map((e) => ({ e, p: db.players.find((p) => p.id === e.playerId) }))
        .filter((x): x is { e: typeof x.e; p: Player } => !!x.p);
      const label = `${trip.team} trip to ${trip.venue} on ${fmtDate(trip.date, { weekday: "long", month: "short", day: "numeric" })}`;
      const who = q.positionLabel ? `traveling ${q.positionLabel}` : "traveling players";
      const names = named.length ? list(named.map((p) => p.name)) : "";
      return {
        sentence:
          (rows.length
            ? `${named.length ? list(rows.map((x) => x.p.name)) : `${rows.length} ${rows.length === 1 ? who.replace(/s$/, "") : who}`} ${rows.length === 1 ? "is" : "are"} missing travel and medical consent for the ${label}. The roster cannot be finalized until it is on file.`
            : named.length
              ? traveling.length
                ? `${names} ${named.length === 1 ? "has" : "have"} consent on file for the ${label}.`
                : `${names} ${named.length === 1 ? "is" : "are"} not on the travel roster for the ${label}.`
              : traveling.length
                ? `All ${who} in your view have consent on file for the ${label}.`
                : `No ${who} in your view are on the roster for the ${label}.`) + tail,
        columns: ["Player", "Guardian", "Trip role"],
        rows: rows.map(({ e, p }) => ({ cells: [p.name, p.guardianName, e.role === "starter" ? "Starter" : "Sub"], href: link(p) })),
        more,
      };
    }

    case "transition": {
      if (!can(role, "viewFullProfile")) return notAvailable(role, "Coaching observations", "are");
      if (!players.length) return empty(noMatch());
      const ids = new Set(players.map((p) => p.id));
      const from = isoIn(-30);
      const rows = db.observations.filter((o) => o.principleId === "p-counterpress" && o.date >= from && ids.has(o.playerId));
      const shown = rows.slice(0, 8);
      const about = named.length ? ` about ${list(players.map((p) => p.name))}` : teamLabel || q.positionLabel ? ` about ${group(2)}` : "";
      return {
        sentence:
          (rows.length
            ? `${rows.length} ${rows.length === 1 ? "observation" : "observations"}${about} ${rows.length === 1 ? "references" : "reference"} Defending in transition in the last 30 days.${rows.length > shown.length ? ` Showing the latest ${shown.length}.` : ""}`
            : `No observations${about} reference Defending in transition in the last 30 days.`) + tail,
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
      const grades = can(role, "viewGrades");
      const more = canOpen(role, "/academics", db) ? { label: "Open Academics", href: "/academics" } : undefined;
      const record = (p: Player) => db.academics.find((a) => a.playerId === p.id);
      // Missing assignment counts are grade detail. Roles without it get the support status instead.
      const byMissing = q.missingWork && grades;
      const flagged = (p: Player) => (byMissing ? (record(p)?.missingAssignments ?? 0) > 0 : record(p)?.status === "needsSupport");
      const yes: [string, string] = byMissing ? ["has missing school work", "have missing school work"] : ["needs academic support", "need academic support"];
      const no: [string, string] = byMissing ? ["has no missing school work", "have no missing school work"] : ["does not need academic support right now", "do not need academic support right now"];
      const toRows = (rows: Player[]) =>
        rows.map((p) => {
          const a = record(p);
          return {
            cells: grades ? [p.name, teamCell(p), p.school, `${a?.missingAssignments ?? 0} assignments`, a?.supportPlan ?? "No plan yet"] : [p.name, teamCell(p), "Needs support"],
            href: link(p),
          };
        });
      const columns = grades ? ["Player", "Team", "School", "Missing work", "Support plan"] : ["Player", "Team", "Status"];

      if (q.trip) {
        const { trip, missing } = pickTrip();
        if (!trip) return empty(missing!, more);
        const pool = scope.filter((p) => inPosition(p) && isNamed(p));
        const traveling = new Set(trip.roster.filter((e) => e.role === "starter" || e.role === "sub").map((e) => e.playerId));
        const onTrip = pool.filter((p) => traveling.has(p.id));
        const rows = onTrip.filter(flagged);
        const what = q.positionLabel ?? "players";
        const before = ` before the trip on ${fmtDate(trip.date)}`;
        let sentence: string;
        if (named.length) {
          sentence = rows.length
            ? `${list(rows.map((p) => p.name))} ${rows.length === 1 ? yes[0] : yes[1]}${before}.`
            : onTrip.length
              ? `${list(onTrip.map((p) => p.name))} ${onTrip.length === 1 ? no[0] : no[1]}.`
              : `${list(named.map((p) => p.name))} ${named.length === 1 ? "is" : "are"} not traveling with the ${trip.team}s to ${trip.venue}.`;
        } else {
          sentence = rows.length
            ? `${rows.length} ${rows.length === 1 ? what.replace(/s$/, "") : what} traveling with the ${trip.team}s to ${trip.venue} ${rows.length === 1 ? yes[0] : yes[1]}${before}.`
            : `No ${what} traveling with the ${trip.team}s to ${trip.venue} ${yes[1]}${before}.`;
        }
        // Nobody on the travel roster is flagged: say so, then list the rest of that squad who are, clearly labelled.
        const others = !rows.length && !named.length ? pool.filter((p) => p.team === trip.team && !traveling.has(p.id) && flagged(p)) : [];
        if (others.length) sentence += ` ${others.length} other ${trip.team} ${others.length === 1 ? what.replace(/s$/, "") : what} not on the travel roster ${others.length === 1 ? yes[0] : yes[1]}, listed below.`;
        return { sentence: sentence + tail, columns, rows: toRows(rows.length ? rows : others), more };
      }

      if (!players.length) return empty(noMatch(), more);
      const rows = players.filter(flagged).sort((a, b) => (record(b)?.missingAssignments ?? 0) - (record(a)?.missingAssignments ?? 0));
      const { shown, note } = capped(rows);
      return { sentence: say(rows, yes, no) + note + tail, columns, rows: toRows(shown), more };
    }

    case "plans": {
      if (!can(role, "viewFullProfile")) return notAvailable(role, "Development plans", "are");
      if (!players.length) return empty(noMatch());
      const window = q.windowDays ?? 30;
      const stale = players.filter((p) => p.planUpdatedDaysAgo >= window).sort((a, b) => b.planUpdatedDaysAgo - a.planUpdatedDaysAgo);
      const rows = named.length ? players : stale;
      const { shown, note } = capped(rows);
      return {
        sentence:
          say(
            stale,
            [`has a development plan that is out of date (not updated in ${window} days or more)`, `have a development plan that is out of date (not updated in ${window} days or more)`],
            [`has a plan updated in the last ${window} days`, `have plans updated in the last ${window} days`],
          ) +
          note +
          tail,
        columns: ["Player", "Team", "Position", "Plan last updated"],
        rows: shown.map((p) => ({ cells: [p.name, teamCell(p), p.position, days(p.planUpdatedDaysAgo)], href: link(p) })),
        more: canOpen(role, "/players", db) ? { label: "Open Players", href: "/players" } : undefined,
      };
    }

    case "focus": {
      if (!can(role, "viewFullProfile")) return notAvailable(role, "Development plans", "are");
      if (!players.length) return empty(noMatch());
      const ids = new Map(players.map((p) => [p.id, p]));
      const areas = db.focusAreas.filter((f) => ids.has(f.playerId));
      const { shown, note } = capped(areas);
      const single = players.length === 1 ? players[0] : null;
      const who = named.length ? list(players.map((p) => p.name)) : `${players.length} ${group(players.length)}`;
      const count = `${areas.length} focus ${areas.length === 1 ? "area" : "areas"}`;
      return {
        sentence:
          (areas.length
            ? single
              ? `${single.name} has ${count}: ${list(areas.map((f) => f.title))}.`
              : `${who} have ${count}.`
            : `${single ? single.name : who} ${single ? "has" : "have"} no focus areas on file.`) +
          note +
          tail,
        columns: ["Player", "Focus area", "Corner", "Progress", "Owner"],
        rows: shown.map((f) => {
          const p = ids.get(f.playerId)!;
          return { cells: [`${p.name} (${p.team})`, f.title, f.corner[0].toUpperCase() + f.corner.slice(1), `${f.progress}%`, f.ownerName], href: link(p) };
        }),
        more: single && link(single) ? { label: "Open the development plan", href: `/players/${single.id}?tab=plan` } : undefined,
      };
    }

    case "compliance": {
      if (!can(role, "viewComplianceDetail") && !can(role, "manageCompliance")) return notAvailable(role, "Compliance detail");
      const more = canOpen(role, "/compliance", db) ? { label: "Open Compliance", href: "/compliance" } : undefined;
      if (!players.length) return empty(noMatch(), more);
      const ids = new Map(players.map((p) => [p.id, p]));
      const items = db.complianceItems.filter((c) => c.group !== "staff" && c.status === "overdue" && ids.has(c.subjectId)).sort((a, b) => (a.due < b.due ? -1 : 1));
      const affected = new Set(items.map((c) => c.subjectId)).size;
      const { shown, note } = capped(items);
      const who = named.length ? list(players.map((p) => p.name)) : "";
      return {
        sentence:
          (items.length
            ? named.length
              ? `${who} ${players.length === 1 ? "has" : "have"} ${items.length} overdue compliance ${items.length === 1 ? "item" : "items"}.`
              : `${affected} ${group(affected)} ${affected === 1 ? "has" : "have"} overdue compliance items (${items.length} in total).`
            : named.length
              ? `${who} ${players.length === 1 ? "has" : "have"} no overdue compliance items.`
              : `No ${group(2)} have overdue compliance items.`) +
          note +
          tail,
        columns: ["Player", "Team", "Requirement", "Due"],
        rows: shown.map((c) => {
          const p = ids.get(c.subjectId)!;
          const req = db.requirements.find((r) => r.id === c.requirementId);
          return { cells: [p.name, teamCell(p), `${req?.name ?? "Requirement"}${c.group === "parents" ? " (guardian)" : ""}`, fmtDate(c.due)], href: link(p) };
        }),
        more,
      };
    }
  }
}
