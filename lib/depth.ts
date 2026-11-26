import type { Dataset, Formation, Player, Position, TeamKey } from "@/data/types";

export interface FormationSlot {
  id: string;
  label: string;
  /** Positions to draw from, in order of preference */
  from: Position[];
  /** Percent across the pitch, left to right */
  x: number;
  /** Percent down the pitch. 0 is the opponent's goal line, 100 is our own. */
  y: number;
}

const GK: FormationSlot = { id: "gk", label: "GK", from: ["GK"], x: 50, y: 91 };

export const FORMATION_SLOTS: Record<Formation, FormationSlot[]> = {
  "4-3-3": [
    GK,
    { id: "lb", label: "LB", from: ["LB", "CB", "RB"], x: 14, y: 70 },
    { id: "lcb", label: "CB", from: ["CB", "CDM"], x: 37, y: 75 },
    { id: "rcb", label: "CB", from: ["CB", "CDM"], x: 63, y: 75 },
    { id: "rb", label: "RB", from: ["RB", "CB", "LB"], x: 86, y: 70 },
    { id: "cdm", label: "CDM", from: ["CDM", "CM"], x: 50, y: 56 },
    { id: "lcm", label: "CM", from: ["CM", "CAM", "CDM"], x: 30, y: 43 },
    { id: "rcm", label: "CM", from: ["CM", "CAM", "CDM"], x: 70, y: 43 },
    { id: "lw", label: "LW", from: ["LW", "RW", "ST"], x: 15, y: 21 },
    { id: "st", label: "ST", from: ["ST", "CAM"], x: 50, y: 13 },
    { id: "rw", label: "RW", from: ["RW", "LW", "ST"], x: 85, y: 21 },
  ],
  "4-2-3-1": [
    GK,
    { id: "lb", label: "LB", from: ["LB", "CB", "RB"], x: 14, y: 70 },
    { id: "lcb", label: "CB", from: ["CB", "CDM"], x: 37, y: 75 },
    { id: "rcb", label: "CB", from: ["CB", "CDM"], x: 63, y: 75 },
    { id: "rb", label: "RB", from: ["RB", "CB", "LB"], x: 86, y: 70 },
    { id: "ldm", label: "CDM", from: ["CDM", "CM"], x: 36, y: 56 },
    { id: "rdm", label: "CDM", from: ["CDM", "CM"], x: 64, y: 56 },
    { id: "lam", label: "LW", from: ["LW", "RW", "CAM"], x: 16, y: 33 },
    { id: "cam", label: "CAM", from: ["CAM", "CM"], x: 50, y: 36 },
    { id: "ram", label: "RW", from: ["RW", "LW", "CAM"], x: 84, y: 33 },
    { id: "st", label: "ST", from: ["ST", "CAM"], x: 50, y: 13 },
  ],
  "3-5-2": [
    GK,
    { id: "lcb", label: "CB", from: ["CB", "LB"], x: 26, y: 75 },
    { id: "ccb", label: "CB", from: ["CB", "CDM"], x: 50, y: 78 },
    { id: "rcb", label: "CB", from: ["CB", "RB"], x: 74, y: 75 },
    { id: "lwb", label: "LWB", from: ["LB", "LW", "RB"], x: 10, y: 50 },
    { id: "cdm", label: "CDM", from: ["CDM", "CM"], x: 50, y: 58 },
    { id: "lcm", label: "CM", from: ["CM", "CAM", "CDM"], x: 32, y: 42 },
    { id: "rcm", label: "CM", from: ["CM", "CAM", "CDM"], x: 68, y: 42 },
    { id: "rwb", label: "RWB", from: ["RB", "RW", "LB"], x: 90, y: 50 },
    { id: "lst", label: "ST", from: ["ST", "LW", "CAM"], x: 38, y: 15 },
    { id: "rst", label: "ST", from: ["ST", "RW", "CAM"], x: 62, y: 15 },
  ],
  "4-4-2": [
    GK,
    { id: "lb", label: "LB", from: ["LB", "CB", "RB"], x: 14, y: 70 },
    { id: "lcb", label: "CB", from: ["CB", "CDM"], x: 37, y: 75 },
    { id: "rcb", label: "CB", from: ["CB", "CDM"], x: 63, y: 75 },
    { id: "rb", label: "RB", from: ["RB", "CB", "LB"], x: 86, y: 70 },
    { id: "lm", label: "LM", from: ["LW", "RW", "CAM"], x: 14, y: 44 },
    { id: "lcm", label: "CM", from: ["CM", "CDM", "CAM"], x: 38, y: 48 },
    { id: "rcm", label: "CM", from: ["CDM", "CM", "CAM"], x: 62, y: 48 },
    { id: "rm", label: "RM", from: ["RW", "LW", "CAM"], x: 86, y: 44 },
    { id: "lst", label: "ST", from: ["ST", "LW", "CAM"], x: 38, y: 15 },
    { id: "rst", label: "ST", from: ["ST", "RW", "CAM"], x: 62, y: 15 },
  ],
};

export interface XISlot {
  slot: FormationSlot;
  player: Player | null;
}

const DEPTH_POSITIONS: Position[] = ["GK", "CB", "LB", "RB", "CDM", "CM", "CAM", "LW", "RW", "ST"];

/**
 * Fills each formation slot from the depth table in order.
 * Injured players are locked out and nobody is used twice.
 */
export function computeXI(db: Dataset, team: TeamKey, formation: Formation): XISlot[] {
  const chart = db.depth[team];
  const byId = new Map(db.players.map((p) => [p.id, p]));
  const used = new Set<string>();
  const slots = FORMATION_SLOTS[formation];
  const picked: (Player | null)[] = slots.map(() => null);

  const take = (pos: Position): Player | null => {
    for (const id of chart?.byPosition[pos] ?? []) {
      const p = byId.get(id);
      if (!p || used.has(id) || p.status === "injured") continue;
      used.add(id);
      return p;
    }
    return null;
  };

  // Pass 1: natural position. Pass 2: fallbacks. Pass 3: anyone fit (outfield only).
  slots.forEach((s, i) => (picked[i] = take(s.from[0])));
  slots.forEach((s, i) => {
    if (picked[i]) return;
    for (const pos of s.from.slice(1)) {
      const p = take(pos);
      if (p) {
        picked[i] = p;
        return;
      }
    }
  });
  slots.forEach((s, i) => {
    if (picked[i] || s.from[0] === "GK") return;
    for (const pos of DEPTH_POSITIONS.filter((x) => x !== "GK")) {
      const p = take(pos);
      if (p) {
        picked[i] = p;
        return;
      }
    }
  });
  return slots.map((slot, i) => ({ slot, player: picked[i] }));
}

/** Seven substitutes: one goalkeeper, then the next fit player at each position by depth rank. */
export function computeBench(db: Dataset, team: TeamKey, formation: Formation, xi: XISlot[] = computeXI(db, team, formation)): Player[] {
  const chart = db.depth[team];
  if (!chart) return [];
  const byId = new Map(db.players.map((p) => [p.id, p]));
  const used = new Set(xi.map((x) => x.player?.id).filter(Boolean) as string[]);
  const fit = (pos: Position) =>
    chart.byPosition[pos].map((id) => byId.get(id)).filter((p): p is Player => !!p && !used.has(p.id) && p.status !== "injured");
  const bench: Player[] = [];
  const gk = fit("GK")[0];
  if (gk) {
    bench.push(gk);
    used.add(gk.id);
  }
  const queues = DEPTH_POSITIONS.filter((p) => p !== "GK").map((pos) => fit(pos));
  for (let rank = 0; bench.length < 7 && queues.some((q) => q.length > rank); rank++) {
    for (const q of queues) {
      if (bench.length >= 7) break;
      if (q[rank]) bench.push(q[rank]);
    }
  }
  return bench;
}

export const ORDINAL = ["1st", "2nd", "3rd", "4th", "5th", "6th", "7th", "8th"];
