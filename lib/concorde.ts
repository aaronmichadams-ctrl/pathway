import { POSITIONS, type Formation, type Position } from "@/data/types";

/**
 * Private team workspace used by /concordefire.
 * Nothing here is seeded: the roster is pasted by the coach and kept in this
 * browser's localStorage only. Real player data must never be committed to the repository.
 */
export const TEAM_NAME = "Concorde Fire U17 West Elite";
export const STORAGE_KEY = "pathway.concordefire.v1";

/** Simple availability for picking a lineup. No medical detail is tracked here. */
export type Availability = "available" | "out";
export const AVAILABILITY_LABEL: Record<Availability, string> = { available: "Available", out: "Unavailable" };

export interface TeamPlayer {
  id: string;
  first: string;
  last: string;
  number: string;
  /** Positions as the coach wrote them, first is the primary position */
  positions: string[];
  /** Set for call-ups from another age group, for example "U16" */
  ageGroup?: string;
  status: Availability;
}

export type Mark = "late" | "excused" | "unexcused";
export interface TeamNote {
  id: string;
  playerId: string;
  date: string;
  corner: "technical" | "tactical" | "physical" | "psychological";
  text: string;
}

export type FixtureType = "League" | "Tournament" | "Friendly";
export const FIXTURE_TYPES: FixtureType[] = ["League", "Tournament", "Friendly"];

export interface Fixture {
  id: string;
  /** ISO date, for example 2026-12-05 */
  date: string;
  /** 24 hour time from the time input, for example 14:30. Empty when not set yet. */
  time: string;
  opponent: string;
  field: string;
  type: FixtureType;
  home: boolean;
}

/** "14:30" -> "2:30 PM" */
export function fmtTime(time: string): string {
  const m = time.match(/^(\d{1,2}):(\d{2})$/);
  if (!m) return "Time to be confirmed";
  const h = Number(m[1]);
  return `${h % 12 === 0 ? 12 : h % 12}:${m[2]} ${h < 12 ? "AM" : "PM"}`;
}

export interface TeamState {
  players: TeamPlayer[];
  formation: Formation;
  /** Position -> ordered player ids. Missing positions fall back to roster order. */
  depth: Record<string, string[]>;
  /** ISO date -> playerId -> mark. No entry means Present. */
  attendance: Record<string, Record<string, Mark>>;
  /** Dates on which a session was held */
  sessions: string[];
  notes: TeamNote[];
  /** Upcoming and past matches entered by the coach */
  fixtures: Fixture[];
}

export const EMPTY_STATE: TeamState = { players: [], formation: "4-3-3", depth: {}, attendance: {}, sessions: [], notes: [], fixtures: [] };

/** Map what a coach writes to the positions the pitch view understands. */
export function toSlot(pos: string): Position | null {
  const p = pos.trim().toUpperCase();
  if ((POSITIONS as string[]).includes(p)) return p as Position;
  const alias: Record<string, Position> = { LWB: "LB", RWB: "RB", DM: "CDM", AM: "CAM", CF: "ST", LM: "LW", RM: "RW", G: "GK", D: "CB", M: "CM", F: "ST" };
  return alias[p] ?? null;
}

export function slotsOf(player: TeamPlayer): Position[] {
  return [...new Set(player.positions.map(toSlot).filter((p): p is Position => !!p))];
}

/**
 * Parse a pasted roster. Accepts lines such as:
 *   Last<tab>First-14(LB/LWB/LW)
 *   Two Word Last    First-8(U16)
 *   First Last, 14, LB/LW          (comma separated also works)
 * Lines that do not look like a player (for example a header row) are skipped and reported.
 */
export function parseRoster(text: string): { players: TeamPlayer[]; skipped: string[] } {
  const players: TeamPlayer[] = [];
  const skipped: string[] = [];
  const add = (first: string, last: string, number: string, rawPositions: string) => {
    const tokens = rawPositions.split(/[\/,\s]+/).map((t) => t.trim().toUpperCase()).filter(Boolean);
    const ageGroup = tokens.find((t) => /^U\d{1,2}$/.test(t));
    players.push({
      id: `cf-${players.length + 1}-${Math.random().toString(36).slice(2, 7)}`,
      first: first.trim(),
      last: last.trim(),
      number: number.trim(),
      positions: tokens.filter((t) => !/^U\d{1,2}$/.test(t)),
      ageGroup,
      status: "available",
    });
  };
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim();
    if (!line) continue;
    // "Last   First-14(LB/LW)" : the first name is the single word before the dash.
    const m = line.match(/^(.+?)[\s\t]+(\S+?)\s*-\s*(\d{1,3})\s*\(([^)]*)\)\s*$/);
    if (m) {
      add(m[2], m[1].replace(/\s+/g, " "), m[3], m[4]);
      continue;
    }
    const parts = line.split(",").map((p) => p.trim());
    if (parts.length >= 2 && /^\d{1,3}$/.test(parts[1])) {
      const names = parts[0].split(/\s+/);
      add(names[0], names.slice(1).join(" ") || names[0], parts[1], parts.slice(2).join("/"));
      continue;
    }
    skipped.push(line);
  }
  return { players, skipped };
}

export function loadState(): TeamState {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return EMPTY_STATE;
    const parsed = JSON.parse(raw) as Partial<TeamState>;
    return { ...EMPTY_STATE, ...parsed, players: Array.isArray(parsed.players) ? parsed.players : [], fixtures: Array.isArray(parsed.fixtures) ? parsed.fixtures : [] };
  } catch {
    return EMPTY_STATE;
  }
}

export function saveState(state: TeamState): boolean {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    return true;
  } catch {
    return false;
  }
}

export function clearState() {
  try {
    window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    // ignore
  }
}

/** Ordered candidates for a position: the coach's saved order first, then anyone else who lists it. */
export function depthFor(state: TeamState, pos: Position): TeamPlayer[] {
  const eligible = state.players.filter((p) => slotsOf(p).includes(pos));
  const saved = (state.depth[pos] ?? []).map((id) => eligible.find((p) => p.id === id)).filter((p): p is TeamPlayer => !!p);
  const rest = eligible
    .filter((p) => !saved.includes(p))
    .sort((a, b) => slotsOf(a).indexOf(pos) - slotsOf(b).indexOf(pos));
  return [...saved, ...rest];
}
