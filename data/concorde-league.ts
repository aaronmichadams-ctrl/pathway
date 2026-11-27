/**
 * League table snapshot for the /concordefire team page.
 * Public team-level standings only (no player data), copied from the GotSport page below.
 * Update SNAPSHOT_DATE and the rows when you want a fresh table.
 */
export const LEAGUE = {
  name: "Southeastern Club Champions League (SCCL), Fall 2026",
  division: "Male U17 Champions League, Bracket A",
  sourceUrl: "https://system.gotsport.com/org_event/events/55940/schedules?group=513470",
  resultsUrl: "https://system.gotsport.com/org_event/events/55940/results?group=513470",
  snapshotDate: "2026-11-27",
  ourTeam: "Concorde Fire CF U17B West Elite",
};

export interface StandingRow {
  rank: number;
  team: string;
  mp: number;
  w: number;
  l: number;
  d: number;
  gf: number;
  ga: number;
  gd: number;
  pts: number;
}

export const STANDINGS: StandingRow[] = [
  { rank: 1, team: "Athens United SA AUSA SCCL B 2009/10 Red", mp: 12, w: 10, l: 0, d: 2, gf: 39, ga: 11, gd: 30, pts: 32 },
  { rank: 2, team: "Concorde Fire CF U17B West Elite", mp: 11, w: 8, l: 1, d: 2, gf: 26, ga: 8, gd: 19, pts: 26 },
  { rank: 3, team: "All-In FC U17B SCCL", mp: 12, w: 7, l: 1, d: 4, gf: 32, ga: 21, gd: 17, pts: 25 },
  { rank: 4, team: "Georgia Storm Soccer Academy 09/10B Premier", mp: 12, w: 8, l: 3, d: 1, gf: 29, ga: 25, gd: 8, pts: 25 },
  { rank: 5, team: "Inter Atlanta FC U17B SCCL Blue", mp: 12, w: 5, l: 3, d: 4, gf: 26, ga: 19, gd: 7, pts: 19 },
  { rank: 6, team: "United Futbol Academy UFA SCCL B2009/10 Gold", mp: 11, w: 5, l: 2, d: 4, gf: 18, ga: 14, gd: 5, pts: 19 },
  { rank: 7, team: "Southern Soccer Academy SSA Swarm SCCL B2009/10 Paulding Elite-FM", mp: 12, w: 5, l: 5, d: 2, gf: 30, ga: 29, gd: 3, pts: 17 },
  { rank: 8, team: "NASA Tophat NTH SCCL B2009/10 Elite Marietta", mp: 12, w: 5, l: 7, d: 0, gf: 24, ga: 27, gd: -4, pts: 15 },
  { rank: 9, team: "Concorde Fire CF U17B Cobb Black", mp: 12, w: 3, l: 6, d: 3, gf: 21, ga: 26, gd: -6, pts: 12 },
  { rank: 10, team: "Concorde Fire CF U17B Alpharetta Elite 2", mp: 12, w: 3, l: 8, d: 1, gf: 20, ga: 35, gd: -20, pts: 10 },
  { rank: 11, team: "Concorde Fire CF U17B South Elite", mp: 9, w: 2, l: 6, d: 1, gf: 18, ga: 23, gd: -6, pts: 7 },
  { rank: 12, team: "Gwinnett Soccer Academy GSA South SCCL B2009/10 Red", mp: 11, w: 1, l: 9, d: 1, gf: 15, ga: 32, gd: -20, pts: 4 },
  { rank: 13, team: "Southern Soccer Academy SSA Swarm SCCL B2009/10 Marietta Elite-AF", mp: 12, w: 0, l: 11, d: 1, gf: 11, ga: 39, gd: -33, pts: 1 },
];

/** West Elite's results from the head-to-head grid. `null` means not played yet. */
export const OUR_RESULTS: { opponent: string; gf: number | null; ga: number | null }[] = [
  { opponent: "Athens United SA AUSA SCCL B 2009/10 Red", gf: 1, ga: 1 },
  { opponent: "All-In FC U17B SCCL", gf: 1, ga: 1 },
  { opponent: "Georgia Storm Soccer Academy 09/10B Premier", gf: 4, ga: 0 },
  { opponent: "Inter Atlanta FC U17B SCCL Blue", gf: 1, ga: 3 },
  { opponent: "United Futbol Academy UFA SCCL B2009/10 Gold", gf: 1, ga: 0 },
  { opponent: "Southern Soccer Academy SSA Swarm SCCL B2009/10 Paulding Elite-FM", gf: 4, ga: 0 },
  { opponent: "NASA Tophat NTH SCCL B2009/10 Elite Marietta", gf: 3, ga: 1 },
  { opponent: "Concorde Fire CF U17B Cobb Black", gf: 2, ga: 0 },
  { opponent: "Concorde Fire CF U17B Alpharetta Elite 2", gf: 5, ga: 1 },
  { opponent: "Concorde Fire CF U17B South Elite", gf: null, ga: null },
  { opponent: "Gwinnett Soccer Academy GSA South SCCL B2009/10 Red", gf: 3, ga: 1 },
  { opponent: "Southern Soccer Academy SSA Swarm SCCL B2009/10 Marietta Elite-AF", gf: 2, ga: 0 },
];
