import { addDays, daysUntil18, isoIn, toIso } from "@/lib/dates";
import { makeRng, type Rng } from "@/lib/rng";
import { buildAttendance, buildMatches, buildProgression, buildSessions, buildWelfare, OPPONENTS } from "./extras";
import {
  applyHeroBody, applyHeroIdentity, heroAcademics, heroAlert, heroFocusAreas, heroObservations, heroReport, heroTrainingItems,
  HERO_NAME, HERO_NUMBER, HERO_SEED_INDEX, HERO_TEAM,
} from "./hero";
import { principleFor, SEED_PRINCIPLES, seedCurriculum } from "./principles";
import { STAFF } from "./staff";
import {
  LINE_OF,
  POSITIONS,
  TEAMS,
  type AcademicRecord,
  type AlertReason,
  type Attendance,
  type Session,
  type Clip,
  type ClipSource,
  type ComplianceItem,
  type ComplianceStatus,
  type Corner,
  type Dataset,
  type DepthChart,
  type FocusArea,
  type ImportedRow,
  type Injury,
  type Observation,
  type ObservationSource,
  type ParentReport,
  type PartnerClub,
  type PipelineStage,
  type Player,
  type Position,
  type PreventionAlert,
  type Prospect,
  type Reinforcement,
  type Reminder,
  type Requirement,
  type RoleKey,
  type Staff,
  type TeamKey,
  type TimetableSlot,
  type TrainingItem,
  type Trip,
  type TripEntry,
} from "./types";

/* ------------------------------------------------------------------ */
/* Name pools (fictional players only)                                 */
/* ------------------------------------------------------------------ */

const FIRST_NAMES = [
  "Mateo", "Elijah", "Kwame", "Santiago", "Darius", "Emeka", "Lucas", "Jalen", "Andre", "Thiago",
  "Malik", "Diego", "Owen", "Tariq", "Nico", "Isaiah", "Rafael", "Desmond", "Kenji", "Amari",
  "Felipe", "Theo", "Omar", "Julian", "Zion", "Marcus", "Ezra", "Joaquin", "Devin", "Kofi",
  "Adrian", "Rohan", "Tobias", "Xavier", "Emilio", "Jonah", "Sekou", "Gavin", "Arjun", "Leandro",
  "Micah", "Hassan", "Elliot", "Ty", "Cruz", "Bennett", "Idris", "Mason", "Camilo", "Reggie",
  "Soren", "Kai", "Ibrahim", "Wesley", "Dante", "Hugo", "Nasir", "Preston", "Yusuf", "Carter",
  "Alonso", "Trey", "Finn", "Samir", "Javon", "Enzo", "Callum", "Daniel", "Chidi", "Pablo",
];

const LAST_NAMES = [
  "Alvarado", "Okonkwo", "Whitfield", "Nakamura", "Delgado", "Hargrove", "Mensah", "Castellanos", "Brooks", "Varga",
  "Achebe", "Lindqvist", "Santoro", "Pruitt", "Dubois", "Kessler", "Oyelaran", "Marchetti", "Tran", "Holloway",
  "Ferreira", "Abernathy", "Kovac", "Salazar", "Thibodeaux", "Nwosu", "Hale", "Zamora", "Petrov", "Ellison",
  "Bautista", "Rahman", "Sterling", "Quintero", "Farrow", "Adeyemi", "Loomis", "Pereira", "Novak", "Gallardo",
  "Winslow", "Osei", "Renfro", "Montoya", "Haddad", "Calloway", "Ibarra", "Tennant", "Sandoval", "Boateng",
  "Ashworth", "Villanueva", "Greer", "Sato", "Marlowe", "Echeverria", "Finch", "Diallo", "Rosario", "Whitaker",
  "Lombardi", "Okafor", "Stroud", "Cisneros", "Vance", "Amoah", "Radcliffe", "Paredes", "Hollis", "Bergstrom",
  "Kamara", "Trujillo", "Yates", "Fontaine", "Morrow", "Aguilar", "Banerjee", "Lockhart", "Solis", "Draper",
];

const GUARDIAN_FIRST = [
  "Monica", "David", "Angela", "Carlos", "Priya", "Marcus", "Elena", "Samuel", "Nadia", "Robert",
  "Yolanda", "Kevin", "Ines", "Terrence", "Grace", "Luis", "Adaeze", "Paul", "Camille", "Hiro",
];

const OTHER_SCHOOLS = [
  "Brookhaven Collegiate",
  "Marietta Park School",
  "Decatur Lakes Academy",
  "Roswell Mill School",
  "Southfield Charter School",
  "Kennesaw Ridge Prep",
];

const TEAM_SIZES: Record<TeamKey, number> = { U13: 22, U14: 23, U15: 24, U16: 25, U18: 26 };

const POSITION_ORDER: Position[] = [
  "GK", "GK", "GK", "CB", "CB", "CB", "CB", "LB", "LB", "RB", "RB", "CDM", "CDM", "CM", "CM", "CM",
  "CAM", "LW", "RW", "ST", "ST", "LW", "RW", "CM", "CAM", "ST",
];

const BASE_HEIGHT: Record<TeamKey, number> = { U13: 153, U14: 160, U15: 167, U16: 172, U18: 177 };
const TEAM_AGE: Record<TeamKey, number> = { U13: 13, U14: 14, U15: 15, U16: 16, U18: 18 };
const NEXT_TEAM_UP: Partial<Record<TeamKey, TeamKey>> = { U13: "U14", U14: "U15", U15: "U16", U16: "U18" };

/* ------------------------------------------------------------------ */
/* Copy pools                                                          */
/* ------------------------------------------------------------------ */

type ObsTemplate = { corner: Corner; sentiment: "positive" | "focus"; text: string };

const OBS_OUTFIELD: ObsTemplate[] = [
  { corner: "technical", sentiment: "positive", text: "First touch out of pressure was clean all session. Opened up on the back foot and played forward quickly." },
  { corner: "technical", sentiment: "focus", text: "Weak foot passing breaks down over 15 yards. Keep him on the two-touch rondo with a weak foot restriction." },
  { corner: "technical", sentiment: "positive", text: "Striking the ball with good shape in the finishing circuit. Six of eight on target from the edge of the box." },
  { corner: "technical", sentiment: "focus", text: "Receiving on the half turn is still inconsistent. Body shape closes when the pass arrives from the left." },
  { corner: "tactical", sentiment: "positive", text: "Scanned before receiving in the 8v8 and found the free man between the lines three times." },
  { corner: "tactical", sentiment: "focus", text: "Slow to recover his shape in defensive transition. Needs to react on the loss, not after the first pass." },
  { corner: "tactical", sentiment: "positive", text: "Pressing triggers were sharp. Led the press on the back pass and forced two turnovers high." },
  { corner: "tactical", sentiment: "focus", text: "Drifts toward the ball and leaves the weak side open. Review the clips on holding width in build-up." },
  { corner: "tactical", sentiment: "positive", text: "Recovery runs were excellent. Sprinted goal side and inside every time the press was beaten." },
  { corner: "tactical", sentiment: "focus", text: "When the counter is not on he still forces it. Work on when to secure possession and reset the attack." },
  { corner: "tactical", sentiment: "positive", text: "Made two great runs in behind to support the break and stretched their back line." },
  { corner: "tactical", sentiment: "positive", text: "Won it and found the first pass forward straight away. Started the attack three times from regains." },
  { corner: "tactical", sentiment: "focus", text: "Rest defense: too far from their striker while we attacked. Needs to stay connected behind the ball." },
  { corner: "tactical", sentiment: "positive", text: "Kept the mid-block compact and shifted with the ball. Line height was right all half." },
  { corner: "technical", sentiment: "positive", text: "Strong 1v1 defending in the wide channel. Stayed on his feet and showed outside." },
  { corner: "physical", sentiment: "positive", text: "Hit a new top speed in the GPS data and repeated high-speed efforts late in the session." },
  { corner: "physical", sentiment: "focus", text: "Deceleration mechanics need work. Landing stiff on the right side in change of direction drills." },
  { corner: "physical", sentiment: "positive", text: "Completed the full gym block with good technique. Ready to progress single-leg strength next week." },
  { corner: "psychological", sentiment: "positive", text: "Took the lead organizing the back line and kept talking after we conceded. Good response." },
  { corner: "psychological", sentiment: "focus", text: "Head dropped after an early mistake and went quiet for ten minutes. Talk through reset routines." },
  { corner: "psychological", sentiment: "positive", text: "Asked for extra film on his own position this week. Driving his own development plan." },
];

const OBS_GK: ObsTemplate[] = [
  { corner: "technical", sentiment: "positive", text: "Set position and footwork across goal looked sharp. Strong hands on low shots to his right." },
  { corner: "technical", sentiment: "focus", text: "Distribution off the left foot under pressure needs repetition. Add it to the warm-up block." },
  { corner: "tactical", sentiment: "positive", text: "Starting position was high and brave. Swept behind the back line twice and started the attack." },
  { corner: "tactical", sentiment: "focus", text: "Late to organize the wall and marking on set pieces. Needs to command earlier." },
  { corner: "psychological", sentiment: "positive", text: "Loud, clear communication all game. Back four trusted his calls on crosses." },
  { corner: "physical", sentiment: "positive", text: "Explosive power in the dive series is improving. Reaching the top corner from a set position." },
];

const WELLNESS_OBS: ObsTemplate[] = [
  { corner: "physical", sentiment: "focus", text: "Reported soreness of 4 out of 5 after the weekend. Load adjusted for today and re-check tomorrow." },
  { corner: "psychological", sentiment: "positive", text: "Sleep and mood scores have been steady at 4 or above all week." },
];

type FocusTemplate = { title: string; drill: string };

const FOCUS: Record<"GK" | "DEF" | "MID" | "ATT", Record<Corner, FocusTemplate[]>> = {
  GK: {
    technical: [
      { title: "Distribution with both feet", drill: "Playing out circuit: 20 driven passes per foot into mini goals" },
      { title: "Handling of crosses", drill: "Cross and collect series with contact, 3 sets of 8" },
    ],
    tactical: [
      { title: "Starting position behind a high line", drill: "8v8 with offside line, sweep and start the attack" },
      { title: "Organizing set pieces", drill: "Set piece walk-through, keeper leads the wall and marking calls" },
    ],
    physical: [
      { title: "Lateral power", drill: "Band-resisted shuffle into dive, 4 sets of 5 each side" },
      { title: "Landing mechanics", drill: "Low dive progression on mats, focus on hip and shoulder contact" },
    ],
    psychological: [
      { title: "Reset after conceding", drill: "Breath and cue word routine, review with the psychologist" },
      { title: "Commanding voice", drill: "Coach-silent small-sided game, keeper gives every instruction" },
    ],
  },
  DEF: {
    technical: [
      { title: "Passing through the first line", drill: "Two-touch rondo 5v2, then split pass gates over 20 yards" },
      { title: "1v1 defending body shape", drill: "1v1 channel defending, show outside, 8 reps each side" },
    ],
    tactical: [
      { title: "Line height and squeezing up", drill: "Back four shadow play with offside triggers on the pass back" },
      { title: "Covering the weak side", drill: "6v6 plus keepers, freeze frames on weak side balance" },
    ],
    physical: [
      { title: "Deceleration and change of direction", drill: "5-0-5 decel series, 2 sets of 6 with video feedback" },
      { title: "Single-leg strength", drill: "Split squat and step-down block, 3 sets of 8" },
    ],
    psychological: [
      { title: "Leading the back line", drill: "Captain a unit in training, set one communication goal per session" },
      { title: "Composure under the press", drill: "Rondo with a consequence rule, reflect after each loss" },
    ],
  },
  MID: {
    technical: [
      { title: "Receiving on the half turn", drill: "Diamond passing with a scan call, receive back foot, 10 minutes" },
      { title: "Weak foot passing range", drill: "Wall pass series weak foot only, 60 reps before training" },
    ],
    tactical: [
      { title: "Scanning before receiving", drill: "Color-call rondo, must name the color before first touch" },
      { title: "Reaction in defensive transition", drill: "4v4 plus 3 transition game, 5 second counter-press rule" },
    ],
    physical: [
      { title: "Repeat sprint ability", drill: "Position-specific runs, 6 by 30 meters with 20 seconds rest" },
      { title: "Hip mobility and core control", drill: "Mobility flow and anti-rotation block, daily 10 minutes" },
    ],
    psychological: [
      { title: "Demanding the ball under pressure", drill: "Target of 40 receptions in the conditioned game" },
      { title: "Self-review habit", drill: "Tag 3 clips per match and bring them to the IDP session" },
    ],
  },
  ATT: {
    technical: [
      { title: "Finishing across the keeper", drill: "Cut-back and far post finishing, 12 reps each side" },
      { title: "1v1 attacking with a change of pace", drill: "1v1 to end zone, two moves, attack the front foot" },
    ],
    tactical: [
      { title: "Timing runs in behind", drill: "Unit pattern with a striker trigger on the open body shape" },
      { title: "Pressing triggers from the front", drill: "Front three press game, score by winning it in the final third" },
    ],
    physical: [
      { title: "Acceleration over the first 5 meters", drill: "Resisted sled starts, 6 by 10 meters" },
      { title: "Hamstring robustness", drill: "Nordic and bridge progression, 2 sets of 5 twice a week" },
    ],
    psychological: [
      { title: "Next-action focus after a miss", drill: "Finishing game where only the second chance counts" },
      { title: "Decision making in the final third", drill: "Film review: pause before the final ball and call the option" },
    ],
  },
};

const CLIP_TITLES = [
  { title: "Build-up from the back vs high press", tags: ["Build-up", "Pressing"] },
  { title: "Counter-press after losing the ball", tags: ["Transition", "Pressing"] },
  { title: "Final third combinations", tags: ["Attacking", "Combination play"] },
  { title: "Defending wide areas and crosses", tags: ["Defending", "Crosses"] },
  { title: "Set pieces: attacking corners", tags: ["Set pieces"] },
  { title: "Switch of play to the weak side", tags: ["Build-up", "Width"] },
  { title: "Midfield rotations in possession", tags: ["Possession", "Rotations"] },
  { title: "1v1 duels, defensive third", tags: ["Defending", "1v1"] },
  { title: "Finishing session highlights", tags: ["Finishing", "Training"] },
  { title: "Goalkeeper distribution under pressure", tags: ["Goalkeeping", "Distribution"] },
  { title: "Rondo and positional play warm-up", tags: ["Training", "Possession"] },
  { title: "Transition to attack, first three passes", tags: ["Transition", "Attacking"] },
  { title: "Mid-block shape and shifting", tags: ["Defending", "Shape"] },
  { title: "Small-sided game: playing between lines", tags: ["Training", "Receiving"] },
];

const CLIP_SOURCES: ClipSource[] = ["Hudl", "Veo", "Hudl", "Sport Session Planner", "Veo", "Upload"];

const VENUES = ["Charlotte, NC", "Nashville, TN", "Tampa, FL", "Raleigh, NC", "Charleston, SC", "Lexington, KY"];

const INJURIES = [
  { bodyArea: "Hamstring (left)", mechanism: "Sprinting, non-contact" },
  { bodyArea: "Ankle (right)", mechanism: "Landing from a header, contact" },
  { bodyArea: "Knee (Osgood-Schlatter)", mechanism: "Overuse during growth phase" },
  { bodyArea: "Groin (adductor)", mechanism: "Change of direction, non-contact" },
  { bodyArea: "Heel (Sever's)", mechanism: "Overuse during growth phase" },
  { bodyArea: "Wrist (left)", mechanism: "Fall in a challenge, contact" },
  { bodyArea: "Quadriceps (right)", mechanism: "Striking the ball, non-contact" },
];

/* ------------------------------------------------------------------ */
/* Requirements                                                        */
/* ------------------------------------------------------------------ */

export const SEED_REQUIREMENTS: Requirement[] = [
  { id: "pl-physical", name: "Annual physical", group: "players", appliesTo: "All players", ageCondition: "all", renewalMonths: 12, blocks: ["training", "match", "travel"] },
  { id: "pl-concussion", name: "Concussion baseline", group: "players", appliesTo: "All players", ageCondition: "all", renewalMonths: 12, blocks: ["match"] },
  { id: "pl-registration", name: "League registration and player pass", group: "players", appliesTo: "All players", ageCondition: "all", renewalMonths: 12, blocks: ["match", "travel"] },
  { id: "pl-safesport", name: "SafeSport Core (18 and older)", group: "players", appliesTo: "Players 18 and older who train with minors. Auto-assigned on the 18th birthday, then annual refresher.", ageCondition: "18plus", renewalMonths: 12, blocks: ["training", "match"] },
  { id: "pl-media", name: "Media release", group: "players", appliesTo: "All players", ageCondition: "all", renewalMonths: null, blocks: [] },
  { id: "pa-conduct", name: "Parent code of conduct", group: "parents", appliesTo: "All parents and guardians", ageCondition: "all", renewalMonths: 12, blocks: [] },
  { id: "pa-emergency", name: "Emergency contacts", group: "parents", appliesTo: "All parents and guardians", ageCondition: "all", renewalMonths: 12, blocks: ["training", "travel"] },
  { id: "pa-travel", name: "Travel and medical consent", group: "parents", appliesTo: "All parents and guardians", ageCondition: "all", renewalMonths: 12, blocks: ["travel"] },
  { id: "pa-records", name: "School records release", group: "parents", appliesTo: "All parents and guardians", ageCondition: "all", renewalMonths: null, blocks: [] },
  { id: "pa-safesport", name: "SafeSport Parent Guide", group: "parents", appliesTo: "All parents and guardians", ageCondition: "all", renewalMonths: null, blocks: [], encouraged: true },
  { id: "st-safesport", name: "SafeSport Core or annual refresher", group: "staff", appliesTo: "All coaches and staff", ageCondition: "all", renewalMonths: 12, blocks: ["training", "match", "travel"] },
  { id: "st-background", name: "Background check", group: "staff", appliesTo: "All coaches and staff", ageCondition: "all", renewalMonths: 24, blocks: ["training", "match", "travel"] },
  { id: "st-cpr", name: "CPR and first aid", group: "staff", appliesTo: "All coaches and staff", ageCondition: "all", renewalMonths: 24, blocks: ["travel"] },
  { id: "st-license", name: "Coaching license", group: "staff", appliesTo: "Coaching staff", ageCondition: "all", renewalMonths: 36, blocks: ["match"] },
  { id: "st-concussion", name: "Concussion training", group: "staff", appliesTo: "All coaches and staff", ageCondition: "all", renewalMonths: 12, blocks: ["training"] },
];

/* ------------------------------------------------------------------ */
/* Helpers                                                             */
/* ------------------------------------------------------------------ */

const BLOCKED_NAMES = new Set(
  [
    "Miles Robinson", "Caleb Wiley", "George Bello", "Brad Guzan", "Noah Cobb", "Ajani Fortune", "Tyler Wolff",
    "Luke Brennan", "Efrain Morales", "Matthew Edwards", "Jay Fortune", "Adyn Torres", "Cooper Sanchez",
  ].map((n) => n.toLowerCase()),
);

function normalizePosition(raw: string): Position {
  const p = raw.trim().toUpperCase();
  if ((POSITIONS as string[]).includes(p)) return p as Position;
  if (p.startsWith("G")) return "GK";
  if (p.includes("BACK") || p === "D" || p === "DEF" || p === "DEFENDER") return "CB";
  if (p === "LM") return "LW";
  if (p === "RM") return "RW";
  if (p.startsWith("M") || p === "DM" || p === "AM") return "CM";
  if (p.startsWith("F") || p.startsWith("S") || p === "CF" || p.includes("W")) return "ST";
  return "CM";
}

function normalizeTeam(raw: string): TeamKey {
  const t = raw.trim().toUpperCase().replace(/[^U0-9]/g, "");
  if ((TEAMS as string[]).includes(t)) return t as TeamKey;
  const n = Number(t.replace("U", ""));
  if (n <= 13) return "U13";
  if (n === 14) return "U14";
  if (n === 15) return "U15";
  if (n === 16) return "U16";
  return "U18";
}

function quarterOf(iso: string): 1 | 2 | 3 | 4 {
  const m = Number(iso.split("-")[1]) || 1;
  return (Math.floor((m - 1) / 3) + 1) as 1 | 2 | 3 | 4;
}

function headCoachOf(team: TeamKey): Staff {
  return STAFF.find((s) => s.role === "headCoach" && s.team === team && !s.sample)!;
}
function assistantOf(team: TeamKey): Staff {
  return STAFF.find((s) => s.role === "assistantCoach" && s.team === team && !s.sample)!;
}
const byId = (id: string) => STAFF.find((s) => s.id === id)!;
const GK_COACH = byId("s-schultze");
const GK_ASSISTANT = byId("s-billington");
const PERF = [byId("s-marinelli"), byId("s-miller"), byId("s-torres")];
const TRAINERS = [byId("s-franklin"), byId("s-kloehs"), byId("s-karweick"), byId("s-bryant"), byId("s-rodriguez")];
const IDP = byId("s-sample-idp");
const DIRECTOR = byId("s-perez");
const PSYCH = byId("s-lazaro");
const EDUCATION = byId("s-lathan");
const SCOUTS = [byId("s-lynch"), byId("s-clayton"), byId("s-gookins")];

/* ------------------------------------------------------------------ */
/* Players                                                             */
/* ------------------------------------------------------------------ */

type Seed = { name: string; team: TeamKey; position: Position; number: number; birthDate?: string; school?: string; guardianEmail?: string };

function sampleSeeds(): Seed[] {
  const rng = makeRng("pathway-roster-v1");
  const used = new Set<string>();
  const seeds: Seed[] = [];
  for (const team of TEAMS) {
    const numbers = rng.shuffle(Array.from({ length: 40 }, (_, i) => i + 2));
    for (let i = 0; i < TEAM_SIZES[team]; i++) {
      let name = "";
      do {
        name = `${rng.pick(FIRST_NAMES)} ${rng.pick(LAST_NAMES)}`;
      } while (used.has(name) || BLOCKED_NAMES.has(name.toLowerCase()));
      used.add(name);
      const position = POSITION_ORDER[i];
      seeds.push({ name, team, position, number: position === "GK" && i === 0 ? 1 : numbers[i] });
    }
  }
  // The hero of the demo storyline replaces the first-choice U15 defensive midfielder.
  const u15 = seeds.filter((x) => x.team === HERO_TEAM);
  const slot = u15[HERO_SEED_INDEX];
  if (slot) {
    const clash = u15.find((x) => x !== slot && x.number === HERO_NUMBER);
    if (clash) clash.number = slot.number;
    slot.name = HERO_NAME;
    slot.number = HERO_NUMBER;
  }
  return seeds;
}

function importedSeeds(rows: ImportedRow[]): Seed[] {
  return rows
    .filter((r) => r.name && r.name.trim())
    .map((r, i) => ({
      name: r.name.trim(),
      team: normalizeTeam(r.team || "U16"),
      position: normalizePosition(r.position || "CM"),
      number: Number(r.number) || i + 1,
      birthDate: /^\d{4}-\d{2}-\d{2}$/.test(r.birthDate?.trim() ?? "") ? r.birthDate.trim() : undefined,
      school: r.school?.trim() || undefined,
      guardianEmail: r.guardianEmail?.trim() || undefined,
    }));
}

function buildPlayers(today: Date, seeds: Seed[], imported: boolean): Player[] {
  const seasonEndYear = today.getMonth() >= 6 ? today.getFullYear() + 1 : today.getFullYear();
  const counters: Record<string, number> = {};
  const players: Player[] = [];

  for (const seed of seeds) {
    counters[seed.team] = (counters[seed.team] ?? 0) + 1;
    const idx = counters[seed.team];
    const id = `${seed.team.toLowerCase()}-${String(idx).padStart(2, "0")}`;
    const rng = makeRng(`player-${id}`);
    const [firstName, ...rest] = seed.name.split(/\s+/);
    const lastName = rest.join(" ") || firstName;

    // Birth date: relative age effect, more players born early in the year.
    let birthDate = seed.birthDate;
    if (!birthDate) {
      const q = rng.pick([1, 1, 1, 1, 2, 2, 2, 3, 3, 4]);
      const month = (q - 1) * 3 + rng.int(0, 2);
      const year = seasonEndYear - TEAM_AGE[seed.team] - (seed.team === "U18" && rng.chance(0.45) ? -1 : 0);
      birthDate = toIso(new Date(year, month, rng.int(1, 28)));
    }

    const schoolRoll = rng.next();
    const schoolSource: Player["schoolSource"] = seed.school
      ? /international/i.test(seed.school)
        ? "ais"
        : /online|virtual/i.test(seed.school)
          ? "online"
          : "other"
      : schoolRoll < 0.38
        ? "ais"
        : schoolRoll < 0.58
          ? "online"
          : "other";
    const school =
      seed.school ??
      (schoolSource === "ais" ? "Atlanta International School" : schoolSource === "online" ? "Online school program" : rng.pick(OTHER_SCHOOLS));
    const baseGrade: Record<TeamKey, number> = { U13: 7, U14: 8, U15: 9, U16: 10, U18: 11 };
    const grade = baseGrade[seed.team] + (rng.chance(0.4) ? 1 : 0);

    const guardianFirst = rng.pick(GUARDIAN_FIRST);
    const guardianName = `${guardianFirst} ${lastName}`;
    const guardianEmail =
      seed.guardianEmail ?? `${guardianFirst}.${lastName}`.toLowerCase().replace(/[^a-z.]/g, "") + "@example.com";

    players.push({
      id,
      name: seed.name,
      firstName,
      lastName,
      team: seed.team,
      position: seed.position,
      line: LINE_OF[seed.position],
      number: seed.number,
      foot: rng.pick(["Right", "Right", "Right", "Left", "Right", "Both", "Left", "Right"] as const),
      birthDate,
      birthQuarter: quarterOf(birthDate),
      school,
      schoolSource,
      grade,
      guardianName,
      guardianEmail,
      status: "available",
      growthPhase: false,
      growthRateCmPerMonth: 0,
      measures: [],
      load: [],
      wellness: [],
      idpAssigned: rng.chance(0.3),
      lastLoggedDaysAgo: rng.pick([0, 1, 1, 2, 2, 3, 3, 4, 5, 6, 8, 9, 11]),
      planUpdatedDaysAgo: rng.pick([3, 6, 9, 12, 15, 18, 22, 26, 34, 41]),
      attendancePct: rng.int(86, 100),
      imported: imported || undefined,
    });
  }

  const hero = imported ? undefined : players.find((p) => p.name === HERO_NAME && p.team === HERO_TEAM);
  if (hero) hero.hero = true;

  // Scripted states so the story is consistent on every page.
  for (const team of TEAMS) {
    const rng = makeRng(`states-${team}`);
    const squad = players.filter((p) => p.team === team && !p.hero);
    if (squad.length === 0) continue;
    const firstOf = (pos: Position, n = 0) => squad.filter((p) => p.position === pos)[n];
    const free = () => rng.shuffle(squad.filter((p) => p.status === "available" && !p.growthPhase && !p.playingUpTo));

    const injured = [firstOf("CB", 1) ?? squad[0], ...(team === "U13" ? [] : [firstOf(team === "U18" ? "ST" : "RW") ?? squad[1]])];
    injured.forEach((p) => p && (p.status = "injured"));

    const modified = [firstOf("GK", 1), team === "U14" || team === "U18" ? firstOf("LB") : undefined];
    modified.forEach((p) => p && p.status === "available" && (p.status = "modified"));

    const capped = firstOf("ST", 1) ?? free()[0];
    if (capped && capped.status === "available") {
      capped.status = "capped";
      capped.minutesCap = 45;
    }

    // Growth phase: more common in the U13 to U15 window.
    const growthCount = team === "U18" ? 1 : team === "U16" ? 2 : 3;
    const growth = [firstOf("CM"), ...free().filter((p) => p.position !== "GK")].filter(Boolean).slice(0, growthCount);
    growth.forEach((p) => {
      if (p && p.status !== "injured") {
        p.growthPhase = true;
        p.idpAssigned = true;
        if (p.status === "available") p.status = "modified";
      }
    });

    // One player playing up with the next age group.
    const up = NEXT_TEAM_UP[team];
    if (up && team !== "U13") {
      const candidate = firstOf("CAM") ?? free()[0];
      if (candidate && candidate.status === "available") candidate.playingUpTo = up;
    }
  }

  // Players turning 18 soon, and one who is already 18 (sample roster only).
  if (!imported) {
    const u18 = players.filter((p) => p.team === "U18" && p.status === "available");
    const setBirthday = (p: Player | undefined, daysFromNow: number) => {
      if (!p) return;
      const d = addDays(today, daysFromNow);
      p.birthDate = toIso(new Date(d.getFullYear() - 18, d.getMonth(), d.getDate()));
      p.birthQuarter = quarterOf(p.birthDate);
    };
    setBirthday(u18[2], 19);
    setBirthday(u18[5], 44);
    setBirthday(u18[7], -52);
  }

  if (hero) applyHeroIdentity(hero, today);
  // A few U15 players have gone two weeks without a note (used by Ask Pathway).
  if (!imported) {
    const quiet = players.filter((p) => p.team === "U15" && !p.hero && p.status === "available");
    [quiet[3], quiet[8], quiet[12]].forEach((p, i) => p && (p.lastLoggedDaysAgo = 15 + i * 2));
  }

  // Physical data
  for (const p of players) {
    const rng = makeRng(`body-${p.id}`);
    const young = p.team !== "U18";
    const normalRate = young ? 0.25 + rng.next() * 0.3 : 0.05 + rng.next() * 0.1;
    const fastRate = 0.85 + rng.next() * 0.3;
    let height = BASE_HEIGHT[p.team] + rng.int(-7, 7) + (p.position === "GK" ? 6 : p.position === "CB" ? 4 : 0);
    const end = height;
    // Walk backwards from today so the latest measure matches the profile.
    const rates: number[] = [];
    for (let m = 0; m < 8; m++) rates.push(p.growthPhase && m >= 4 ? fastRate : normalRate);
    height = end - rates.reduce((a, b) => a + b, 0);
    for (let m = 0; m < 8; m++) {
      height += rates[m];
      const h = Math.round(height * 10) / 10;
      p.measures.push({
        date: isoIn(-30 * (7 - m), today),
        heightCm: h,
        weightKg: Math.round(((h - 100) * 0.82 - (young ? 4 : 0) + (rng.next() - 0.5) * 2 + m * 0.2) * 10) / 10,
      });
    }
    p.growthRateCmPerMonth = Math.round((p.growthPhase ? fastRate : normalRate) * 100) / 100;

    const dow = (today.getDay() + 6) % 7; // days since Monday
    const baseLoad = rng.int(290, 400);
    for (let w = 5; w >= 0; w--) {
      let minutes = baseLoad + rng.int(-45, 45);
      const reduced = p.growthPhase && w <= 2;
      if (reduced) minutes = Math.round(minutes * 0.68);
      if (p.status === "injured" && w <= 2) minutes = w === 2 ? rng.int(90, 140) : rng.int(0, 45);
      if (p.status === "capped" && w === 1) minutes = Math.round(minutes * 1.35);
      if (w === 0) minutes = Math.round(minutes * Math.min(1, (dow + 1) / 6));
      p.load.push({ weekOf: isoIn(-dow - 7 * w, today), minutes, reduced });
    }

    const wellnessDrop = p.status === "capped" || (p.growthPhase && rng.chance(0.6)) || rng.chance(0.06);
    for (let d = 6; d >= 0; d--) {
      const dip = wellnessDrop && d <= 2 ? 1 : 0;
      p.wellness.push({
        date: isoIn(-d, today),
        sleep: Math.max(1, rng.int(3, 5) - dip),
        soreness: Math.min(5, rng.int(1, 3) + dip * 2),
        mood: Math.max(1, rng.int(3, 5) - dip),
        energy: Math.max(1, rng.int(3, 5) - dip),
      });
    }
  }
  if (hero) applyHeroBody(hero, today);
  return players;
}

/* ------------------------------------------------------------------ */
/* Everything else                                                     */
/* ------------------------------------------------------------------ */

function buildInjuries(today: Date, players: Player[]): Injury[] {
  return players
    .filter((p) => p.status === "injured")
    .map((p, i) => {
      const rng = makeRng(`injury-${p.id}`);
      const kind = p.team === "U16" ? INJURIES[0] : INJURIES[(i + 1) % INJURIES.length];
      const stage = (p.team === "U16" && p.position === "CB" ? 0 : rng.pick([0, 1, 1])) as 0 | 1;
      return {
        id: `inj-${p.id}`,
        playerId: p.id,
        bodyArea: kind.bodyArea,
        mechanism: kind.mechanism,
        date: isoIn(-rng.int(6, 20), today),
        estimatedReturn: isoIn(rng.int(9, 28), today),
        stage,
        loggedBy: TRAINERS[i % TRAINERS.length].name,
        active: true,
      };
    });
}

function buildAlerts(today: Date, players: Player[]): PreventionAlert[] {
  const alerts: PreventionAlert[] = [];
  const add = (p: Player, reason: AlertReason, detail: string, suggestion: string, daysAgo: number) =>
    alerts.push({ id: `al-${p.id}-${reason}`, playerId: p.id, reason, detail, suggestion, date: isoIn(-daysAgo, today), status: "open" });

  for (const p of players) {
    const rng = makeRng(`alert-${p.id}`);
    if (p.hero) {
      alerts.push(heroAlert(today));
      continue;
    }
    if (p.growthPhase) {
      add(
        p,
        "growthRate",
        `Height up ${(p.growthRateCmPerMonth * 3).toFixed(1)} cm in the last 3 months (${p.growthRateCmPerMonth.toFixed(2)} cm per month).`,
        "Keep total load 30 percent below baseline for 2 more weeks. Remove plyometrics and limit repeated sprints.",
        rng.int(0, 3),
      );
    }
    if (p.status === "capped") {
      add(
        p,
        "minutesJump",
        "Match minutes jumped from 95 to 180 across the last two weekends.",
        `Cap match minutes at ${p.minutesCap ?? 45} this weekend and add a recovery session on match day plus one.`,
        1,
      );
    }
    const last3 = p.wellness.slice(-3);
    const avgSore = last3.reduce((a, w) => a + w.soreness, 0) / Math.max(1, last3.length);
    if (avgSore >= 4 && p.status !== "injured") {
      add(
        p,
        "wellnessTrend",
        `Soreness has averaged ${avgSore.toFixed(1)} out of 5 for three days and sleep is down.`,
        "Check in before training. Move to a modified session if soreness is still 4 or higher.",
        0,
      );
    }
    if (p.status === "available" && !p.growthPhase && rng.chance(0.05)) {
      add(
        p,
        "loadSpike",
        "This week's training load is 38 percent above his 4 week average.",
        "Drop one high-intensity block on Thursday and monitor wellness scores.",
        rng.int(0, 2),
      );
    } else if (p.status === "available" && rng.chance(0.03)) {
      add(
        p,
        "previousInjury",
        "Returned from a hamstring strain 5 weeks ago and high-speed running is climbing quickly.",
        "Hold high-speed distance at last week's level and keep the Nordic program twice a week.",
        rng.int(1, 4),
      );
    }
  }
  return alerts;
}

function authorsFor(p: Player) {
  const hc = headCoachOf(p.team);
  const ac = assistantOf(p.team);
  return { hc, ac };
}

function buildObservations(today: Date, players: Player[]): Observation[] {
  const out: Observation[] = [];
  for (const p of players) {
    if (p.hero) {
      out.push(...heroObservations(today));
      continue;
    }
    const rng = makeRng(`obs-${p.id}`);
    const { hc, ac } = authorsFor(p);
    const pool = p.position === "GK" ? [...OBS_GK, ...OBS_OUTFIELD.filter((o) => o.corner === "psychological")] : OBS_OUTFIELD;
    const picks = rng.shuffle(pool).slice(0, rng.int(4, 6));
    let day = Math.max(p.lastLoggedDaysAgo, 0);
    picks.forEach((t, i) => {
      let author: Staff = t.corner === "physical" ? PERF[(i + p.number) % PERF.length] : rng.chance(0.55) ? hc : ac;
      if (p.position === "GK" && t.corner !== "physical" && rng.chance(0.7)) author = rng.chance(0.6) ? GK_COACH : GK_ASSISTANT;
      if (p.idpAssigned && i === 2) author = IDP;
      const source: ObservationSource = t.corner === "physical" ? "session" : rng.pick(["voice", "voice", "session", "video"] as const);
      out.push({
        id: `obs-${p.id}-${i}`,
        playerId: p.id,
        authorId: author.id,
        authorName: author.name,
        authorRole: author.title,
        corner: t.corner,
        source,
        sentiment: t.sentiment,
        text: t.text,
        date: isoIn(-day, today),
        principleId: principleFor(t.text),
      });
      day += rng.int(2, 6);
    });
    if (p.growthPhase || p.status === "capped") {
      const t = WELLNESS_OBS[0];
      const author = PERF[p.number % PERF.length];
      out.push({
        id: `obs-${p.id}-w`,
        playerId: p.id,
        authorId: author.id,
        authorName: author.name,
        authorRole: author.title,
        corner: t.corner,
        source: "wellness",
        sentiment: t.sentiment,
        text: t.text,
        date: isoIn(-1, today),
      });
    }
  }
  return out.sort((a, b) => (a.date < b.date ? 1 : -1));
}

function buildFocusAreas(players: Player[]): FocusArea[] {
  const out: FocusArea[] = [];
  for (const p of players) {
    if (p.hero) {
      out.push(...heroFocusAreas());
      continue;
    }
    const rng = makeRng(`focus-${p.id}`);
    const { hc, ac } = authorsFor(p);
    const corners = rng.shuffle(["technical", "tactical", "physical", "psychological"] as Corner[]).slice(0, 3);
    corners.forEach((corner, i) => {
      const t = rng.pick(FOCUS[p.line][corner]);
      const owner =
        corner === "physical"
          ? PERF[p.number % PERF.length]
          : corner === "psychological"
            ? rng.chance(0.4)
              ? PSYCH
              : hc
            : p.position === "GK"
              ? GK_COACH
              : corner === "technical"
                ? p.idpAssigned
                  ? IDP
                  : ac
                : hc;
      out.push({
        id: `fa-${p.id}-${i}`,
        playerId: p.id,
        corner,
        title: t.title,
        drill: t.drill,
        ownerId: owner.id,
        ownerName: owner.name,
        progress: rng.int(20, 90),
        principleId: principleFor(t.title),
        approved: p.planUpdatedDaysAgo < 30,
      });
    });
  }
  return out;
}

function buildClips(today: Date, players: Player[], focusAreas: FocusArea[]): Clip[] {
  const out: Clip[] = [];
  for (const team of TEAMS) {
    const rng = makeRng(`clips-${team}`);
    const squad = players.filter((p) => p.team === team || p.playingUpTo === team);
    if (squad.length === 0) continue;
    const titles = rng.shuffle(CLIP_TITLES);
    titles.forEach((t, i) => {
      const isGk = t.tags.includes("Goalkeeping");
      const candidates = isGk ? squad.filter((p) => p.position === "GK") : squad.filter((p) => p.position !== "GK");
      const tagged = rng.shuffle(candidates).slice(0, rng.int(1, 3));
      const fa = tagged[0] && rng.chance(0.5) ? focusAreas.find((f) => f.playerId === tagged[0].id) : undefined;
      const mins = rng.int(0, 88);
      out.push({
        id: `clip-${team}-${i}`,
        team,
        playerIds: tagged.map((p) => p.id),
        title: t.title,
        source: CLIP_SOURCES[(i + team.length) % CLIP_SOURCES.length],
        duration: `${rng.int(0, 2)}:${String(rng.int(10, 59)).padStart(2, "0")}`,
        timestamp: `${String(mins).padStart(2, "0")}:${String(rng.int(0, 59)).padStart(2, "0")}`,
        date: isoIn(-rng.int(1, 28), today),
        tags: t.tags,
        focusAreaId: fa?.id,
      });
    });
  }
  // Marcus has three fixed clips, linked to his focus areas.
  const heroP = players.find((p) => p.hero);
  if (heroP) {
    out.forEach((c) => (c.playerIds = c.playerIds.filter((id) => id !== heroP.id)));
    const fas = focusAreas.filter((f) => f.playerId === heroP.id);
    const wanted = ["Counter-press after losing the ball", "Midfield rotations in possession", "Small-sided game: playing between lines"];
    wanted.forEach((title, i) => {
      const c = out.find((x) => x.team === heroP.team && x.title === title);
      if (c) {
        c.playerIds = [heroP.id, ...c.playerIds.slice(0, 1)];
        c.focusAreaId = fas[i === 0 ? 0 : 1]?.id;
        c.date = isoIn(-(3 + i * 4), today);
      }
    });
  }
  // Make sure every player has at least one clip.
  for (const p of players) {
    if (!out.some((c) => c.playerIds.includes(p.id))) {
      const teamClips = out.filter((c) => c.team === p.team);
      const rng = makeRng(`clipfill-${p.id}`);
      if (teamClips.length) rng.pick(teamClips).playerIds.push(p.id);
    }
  }
  return out.sort((a, b) => (a.date < b.date ? 1 : -1));
}

function buildTrainingItems(players: Player[], focusAreas: FocusArea[], injuries: Injury[]): TrainingItem[] {
  const out: TrainingItem[] = [];
  const push = (p: Player, s: Staff, role: RoleKey, corner: Corner, priority: TrainingItem["priority"], note: string, constraint = false) =>
    out.push({
      id: `ti-${p.id}-${out.length}`,
      playerId: p.id,
      raisedById: s.id,
      raisedByName: s.name,
      role,
      corner,
      priority,
      note,
      constraint,
      approved: false,
      principleId: constraint ? undefined : principleFor(note),
    });

  for (const p of players) {
    if (p.hero) continue;
    const rng = makeRng(`items-${p.id}`);
    const { hc, ac } = authorsFor(p);
    const fas = focusAreas.filter((f) => f.playerId === p.id);
    const perf = PERF[p.number % PERF.length];
    const trainer = TRAINERS[p.number % TRAINERS.length];
    const tech = fas.find((f) => f.corner === "technical") ?? fas[0];
    const tact = fas.find((f) => f.corner === "tactical") ?? fas[1] ?? fas[0];

    if (tact) push(p, hc, "headCoach", tact.corner, "high", `${tact.title}. Build it into the unit work on Tuesday and Thursday.`);
    if (tech) push(p, ac, "assistantCoach", tech.corner, "medium", `${tech.title}. 15 minutes before training: ${tech.drill.toLowerCase()}.`);
    if (p.position === "GK") push(p, GK_COACH, "gkCoach", "technical", "high", "Distribution under pressure. Add 20 minutes with the back four on playing out.");
    if (p.idpAssigned) push(p, IDP, "idp", "technical", "medium", "Individual session Wednesday: position-specific receiving and first pass forward.");
    if (rng.chance(0.5)) push(p, perf, "performance", "physical", "low", "Maintain the gym program. Progress single-leg strength if wellness stays at 4 or above.");
    if (rng.chance(0.2)) push(p, DIRECTOR, "director", "tactical", "medium", "Pathway note: give him minutes in a second position this month to widen his profile.");
    if (rng.chance(0.25)) push(p, PSYCH, "education", "psychological", "low", "Short check-in on match-day routines before the weekend.");

    if (p.growthPhase)
      push(p, perf, "performance", "physical", "high", "Growth phase: total load capped at 70 percent of baseline. No plyometrics, no repeated sprint blocks.", true);
    if (p.status === "capped")
      push(p, perf, "performance", "physical", "high", `Minutes cap: maximum ${p.minutesCap ?? 45} match minutes this weekend.`, true);
    const inj = injuries.find((i) => i.playerId === p.id && i.active);
    if (inj)
      push(p, trainer, "medical", "physical", "high", `Return to play: ${inj.bodyArea}. Rehab only, no team training until cleared to the next stage.`, true);
    else if (p.status === "modified" && !p.growthPhase)
      push(p, trainer, "medical", "physical", "high", "Modified training: non-contact only this week. Re-assess on Friday.", true);
  }
  return out;
}

function buildCompliance(today: Date, players: Player[], requirements: Requirement[], imported: boolean): ComplianceItem[] {
  const out: ComplianceItem[] = [];
  const dueFor = (status: ComplianceStatus, rng: Rng) =>
    status === "complete" ? isoIn(rng.int(45, 330), today) : status === "dueSoon" ? isoIn(rng.int(3, 28), today) : isoIn(-rng.int(3, 38), today);

  const u16 = players.filter((p) => p.team === "U16");
  // Scripted blockers for the U16 trip.
  const consentMissing = new Set([u16[6]?.id, u16[15]?.id].filter(Boolean));
  const physicalOverdue = new Set([u16[19]?.id].filter(Boolean));

  for (const p of players) {
    const rng = makeRng(`comp-${p.id}`);
    const until18 = daysUntil18(p.birthDate);
    for (const r of requirements.filter((x) => x.group !== "staff")) {
      let status: ComplianceStatus;
      const roll = rng.next();
      status = roll < 0.9 ? "complete" : roll < 0.96 ? "dueSoon" : "overdue";
      let due = "";
      if (r.id === "pl-safesport") {
        if (until18 > 60) continue;
        if (until18 > 0) {
          status = "upcoming";
          due = isoIn(until18, today);
        } else {
          status = "dueSoon";
          due = isoIn(Math.max(4, 30 + until18 + 60), today);
        }
      }
      if (r.encouraged && status === "overdue") status = "dueSoon";
      if (p.hero) status = "complete";
      if (r.id === "pa-travel" && consentMissing.has(p.id)) status = "overdue";
      if (r.id === "pl-physical" && physicalOverdue.has(p.id)) status = "overdue";
      if (p.team === "U16" && (r.id === "pa-travel" || r.id === "pl-physical" || r.id === "pl-registration" || r.id === "pa-emergency")) {
        // Keep the U16 trip story tidy: only the scripted blockers are overdue.
        const scripted = (r.id === "pa-travel" && consentMissing.has(p.id)) || (r.id === "pl-physical" && physicalOverdue.has(p.id));
        if (!scripted) status = "complete";
      }
      out.push({
        id: `ci-${r.id}-${p.id}`,
        group: r.group,
        subjectId: p.id,
        subjectName: r.group === "parents" ? `${p.guardianName} (parent of ${p.name})` : p.name,
        team: p.team,
        requirementId: r.id,
        status,
        due: due || dueFor(status, rng),
        reminded: false,
      });
    }
  }

  for (const s of STAFF) {
    const rng = makeRng(`comp-${s.id}`);
    const coaching = s.group === "Coaching" || s.group === "Goalkeeping";
    for (const r of requirements.filter((x) => x.group === "staff")) {
      if (r.id === "st-license" && !coaching) continue;
      // Real staff are always fully compliant. Only sample staff carry open items.
      let status: ComplianceStatus = "complete";
      if (s.sample) {
        const roll = rng.next();
        status = roll < 0.45 ? "complete" : roll < 0.7 ? "dueSoon" : "overdue";
        if (s.id === "s-sample-coach" && r.id === "st-background") status = "overdue";
        if (s.id === "s-sample-idp" && r.id === "st-cpr") status = "dueSoon";
        if (s.id === "s-sample-idp" && r.id === "st-background") status = "complete";
      }
      out.push({
        id: `ci-${r.id}-${s.id}`,
        group: "staff",
        subjectId: s.id,
        subjectName: s.sample ? `${s.name} (Sample staff)` : s.name,
        team: s.team,
        requirementId: r.id,
        status,
        due: dueFor(status, rng),
        reminded: false,
      });
    }
  }
  void imported;
  return out;
}

const XI_QUOTA: Partial<Record<Position, number>> = { GK: 1, CB: 2, LB: 1, RB: 1, CDM: 1, CM: 2, LW: 1, RW: 1, ST: 1 };

function buildDepth(players: Player[]): Record<TeamKey, DepthChart> {
  const out = {} as Record<TeamKey, DepthChart>;
  for (const team of TEAMS) {
    const squad = players.filter((p) => p.team === team);
    const guests = players.filter((p) => p.playingUpTo === team);
    const byPosition = Object.fromEntries(POSITIONS.map((pos) => [pos, [] as string[]])) as Record<Position, string[]>;
    for (const p of squad) byPosition[p.position].push(p.id);
    for (const g of guests) byPosition[g.position].splice(1, 0, g.id);
    // Last XI ignores current availability, so "Compare last XI" shows real changes.
    const lastXI: string[] = [];
    for (const pos of POSITIONS) lastXI.push(...byPosition[pos].filter((id) => squad.some((p) => p.id === id)).slice(0, XI_QUOTA[pos] ?? 0));
    out[team] = { formation: "4-3-3", byPosition, lastXI };
  }
  return out;
}

function buildTrips(today: Date, players: Player[]): Trip[] {
  // Away trips are on match days, so they always fall on a weekend: the first on the coming Saturday
  // (Sunday when today is already Saturday), then the two Saturdays after it. This keeps
  // "this weekend" true on whatever day the demo is opened.
  const toSaturday = (6 - today.getDay() + 7) % 7;
  const first = toSaturday === 0 ? 1 : toSaturday;
  const saturday = toSaturday === 0 ? 0 : toSaturday;
  const plan: { team: TeamKey; inDays: number; idx: number }[] = [
    { team: "U16", inDays: first, idx: 0 },
    { team: "U15", inDays: saturday + 7, idx: 1 },
    { team: "U14", inDays: saturday + 14, idx: 2 },
  ];
  return plan
    .filter((t) => players.some((p) => p.team === t.team))
    .map((t) => {
      const rng = makeRng(`trip-${t.team}`);
      const squad = players.filter((p) => p.team === t.team || p.playingUpTo === t.team);
      const quota: Partial<Record<Position, number>> = { ...XI_QUOTA };
      const roster: TripEntry[] = [];
      let subs = 0;
      let room = 201;
      let inRoom = 0;
      const nextRoom = () => {
        if (inRoom === 2) {
          room += 1;
          inRoom = 0;
        }
        inRoom += 1;
        return String(room);
      };
      // Starters first, then subs, then reserves.
      const starters = new Set<string>();
      for (const p of squad) {
        if (p.status === "injured") continue;
        if ((quota[p.position] ?? 0) > 0) {
          quota[p.position] = (quota[p.position] ?? 0) - 1;
          starters.add(p.id);
        }
      }
      for (const p of squad) {
        let role: TripEntry["role"];
        if (p.status === "injured") role = "notTraveling";
        else if (starters.has(p.id)) role = "starter";
        else if (subs < 7) {
          role = "sub";
          subs += 1;
        } else role = "reserve";
        const traveling = role === "starter" || role === "sub";
        roster.push({ playerId: p.id, role, room: traveling ? nextRoom() : "", schoolExcused: traveling ? rng.chance(0.8) : false });
      }
      return {
        id: `trip-${t.team}`,
        team: t.team,
        opponent: OPPONENTS[t.idx],
        venue: VENUES[t.idx],
        date: isoIn(t.inDays, today),
        departTime: ["6:30 AM", "7:15 AM", "8:00 AM"][t.idx],
        spots: 18,
        schoolDaysMissed: t.idx === 0 ? 2 : 1,
        classesMissed: t.idx === 0 ? 11 : 6,
        workRequestsReceived: t.idx === 0 ? 7 : 3,
        workRequestsPending: t.idx === 0 ? 4 : 3,
        roster,
        finalized: false,
      };
    });
}

function buildAcademics(players: Player[]): AcademicRecord[] {
  return players.map((p) => {
    if (p.hero) return heroAcademics();
    const rng = makeRng(`school-${p.id}`);
    const needs = rng.chance(0.14);
    const base = needs ? 2.3 + rng.next() * 0.5 : 3.0 + rng.next() * 0.9;
    const drift = needs ? -0.12 : 0.03;
    const gpaTrend = [0, 1, 2, 3].map((i) => Math.min(4, Math.round((base + drift * i + (rng.next() - 0.5) * 0.15) * 100) / 100));
    const missing = needs ? rng.int(3, 8) : rng.pick([0, 0, 0, 1, 1, 2]);
    const older = p.team === "U16" || p.team === "U18";
    return {
      playerId: p.id,
      gpaTrend,
      attendancePct: needs ? rng.int(82, 91) : rng.int(93, 100),
      missingAssignments: missing,
      missingOnTravelDays: Math.min(missing, needs ? rng.int(1, 4) : rng.int(0, 1)),
      studyHallPct: needs ? rng.int(60, 85) : rng.int(85, 100),
      status: needs ? "needsSupport" : "onTrack",
      ncaaCoreCompleted: older ? (p.team === "U18" ? rng.int(9, 14) : rng.int(5, 9)) - (needs ? 2 : 0) : undefined,
      supportPlan: needs
        ? rng.pick([
            "Two study hall blocks per week and a weekly teacher check-in",
            "Tutor for math on Wednesdays, work packet before each trip",
            "Reduced travel load until missing work is cleared",
            "Daily planner review with the Education Officer",
          ])
        : undefined,
      supportPlanApproved: needs ? rng.chance(0.5) : false,
    };
  });
}

const TIMETABLE: TimetableSlot[] = [
  { day: "Mon", time: "8:15 AM", label: "English", kind: "class" },
  { day: "Mon", time: "10:00 AM", label: "Algebra II", kind: "class" },
  { day: "Mon", time: "1:00 PM", label: "Biology", kind: "class" },
  { day: "Mon", time: "5:45 PM", label: "Training", kind: "training" },
  { day: "Tue", time: "8:15 AM", label: "World History", kind: "class" },
  { day: "Tue", time: "10:00 AM", label: "Spanish", kind: "class" },
  { day: "Tue", time: "1:00 PM", label: "Algebra II", kind: "class" },
  { day: "Tue", time: "5:45 PM", label: "Training and gym", kind: "training" },
  { day: "Wed", time: "8:15 AM", label: "English", kind: "class" },
  { day: "Wed", time: "10:00 AM", label: "Biology lab", kind: "class" },
  { day: "Wed", time: "4:00 PM", label: "Study hall", kind: "studyHall" },
  { day: "Wed", time: "5:45 PM", label: "Recovery and IDP", kind: "training" },
  { day: "Thu", time: "8:15 AM", label: "World History", kind: "class" },
  { day: "Thu", time: "10:00 AM", label: "Spanish", kind: "class" },
  { day: "Thu", time: "1:00 PM", label: "Algebra II", kind: "class" },
  { day: "Thu", time: "5:45 PM", label: "Training", kind: "training" },
  { day: "Fri", time: "8:15 AM", label: "English (missed for travel)", kind: "travel" },
  { day: "Fri", time: "10:00 AM", label: "Biology (missed for travel)", kind: "travel" },
  { day: "Fri", time: "1:00 PM", label: "Team departure", kind: "travel" },
];

function buildPipeline(today: Date, players: Player[], injuries: Injury[]) {
  const partnerClubs: PartnerClub[] = [
    // Placeholders only. No real club is named or shown as sharing player data.
    { id: "club-a", name: "Local Club 1", status: "placeholder", players: 0, lastSync: "" },
    { id: "club-b", name: "Local Club 2", status: "placeholder", players: 0, lastSync: "" },
    { id: "club-c", name: "Local Club 3", status: "placeholder", players: 0, lastSync: "" },
  ];
  const rng = makeRng("pipeline-v1");
  const used = new Set(players.map((p) => p.name));
  const freshName = () => {
    let n = "";
    do {
      n = `${rng.pick(FIRST_NAMES)} ${rng.pick(LAST_NAMES)}`;
    } while (used.has(n) || BLOCKED_NAMES.has(n.toLowerCase()));
    used.add(n);
    return n;
  };
  const clubNotes = [
    "Best 1v1 attacker in his age group. Plays a year up on weekends.",
    "Very coachable. Two-footed and comfortable receiving under pressure.",
    "Late birthday, still small, but reads the game a step ahead.",
    "Natural leader. Organizes the group without being asked.",
    "Quick over 10 yards. Needs work on his weak foot.",
    "Calm on the ball in tight spaces. Strong first touch.",
  ];
  const scoutNotes = [
    "Watched 60 minutes. Scans early and plays forward. Worth a second look against stronger opposition.",
    "Stood out at the ID session. Pressed with intent and wanted the ball every time.",
    "Good trial week. Fit in with the U13 group technically, physically a year behind.",
    "Consistent across three viewings. Recommend an offer conversation with the family.",
    "Bright in small-sided games. Want to see him in an 11v11 before the next step.",
  ];
  const stages: PipelineStage[] = ["Watching", "Watching", "Watching", "ID session invited", "ID session invited", "Trial", "Trial", "Offer"];
  const prospectPositions: Position[] = ["CM", "ST", "CB", "LW", "GK", "RB", "CAM", "RW", "CDM", "LB"];
  const prospects: Prospect[] = Array.from({ length: 18 }, (_, i) => {
    const stage = stages[i % stages.length];
    const scout = SCOUTS[i % SCOUTS.length];
    const lastSeen = isoIn(-rng.int(2, 40), today);
    const notes = [
      { author: "Club coach", role: i % 5 === 4 ? "Local Club 2" : "Local Club 1", text: rng.pick(clubNotes), date: isoIn(-rng.int(30, 70), today) },
      ...(stage !== "Watching" || rng.chance(0.6)
        ? [{ author: scout.name, role: scout.title, text: scoutNotes[Math.min(scoutNotes.length - 1, stages.indexOf(stage) + rng.int(0, 1))], date: lastSeen }]
        : []),
    ];
    return {
      id: `pro-${i + 1}`,
      name: freshName(),
      clubId: i % 5 === 4 ? "club-b" : i % 7 === 6 ? "club-c" : "club-a",
      ageGroup: i % 3 === 0 ? "U11" : "U12",
      position: prospectPositions[i % prospectPositions.length],
      birthQuarter: rng.pick([1, 1, 2, 2, 3, 4] as const),
      stage,
      lastSeenBy: scout.name,
      lastSeen,
      notes,
    };
  });

  const reinforcements: Reinforcement[] = [];
  const gapPlayers = players.filter((p) => p.status === "injured" && p.team !== "U13" && p.team !== "U14");
  const ageFor: Record<TeamKey, string[]> = { U13: ["U13"], U14: ["U14"], U15: ["U15"], U16: ["U16", "U17"], U18: ["U17", "U19"] };
  const matchNotes = [
    "ECNL starter, 14 of 16 matches this season. Left-sided, strong in the air.",
    "Captain of his ECNL side. Comfortable stepping in with the ball.",
    "Top scorer in his ECNL conference. Runs in behind well.",
    "Quick and direct. Would give immediate cover while the group is short.",
  ];
  gapPlayers.forEach((p, i) => {
    const inj = injuries.find((x) => x.playerId === p.id);
    for (let k = 0; k < 2; k++) {
      reinforcements.push({
        id: `rf-${p.id}-${k}`,
        name: freshName(),
        clubId: "club-a",
        ageGroup: rng.pick(ageFor[p.team]),
        position: p.position,
        gapTeam: p.team,
        gapReason: `${p.team} ${p.position} gap: ${p.name} injured${inj ? `, ${inj.bodyArea.toLowerCase()}` : ""}`,
        note: matchNotes[(i + k) % matchNotes.length],
        trialRequested: false,
      });
    }
  });
  return { partnerClubs, prospects, reinforcements };
}

function buildReports(today: Date, players: Player[], focusAreas: FocusArea[]): ParentReport[] {
  return players.map((p) => {
    if (p.hero) return heroReport(today);
    const rng = makeRng(`report-${p.id}`);
    const fas = focusAreas.filter((f) => f.playerId === p.id);
    const roll = rng.next();
    const status: ParentReport["status"] = roll < 0.6 ? "sent" : roll < 0.85 ? "draft" : "due";
    const strength = rng.pick([
      "has trained with real focus this month",
      "has been one of the most consistent players in the group this month",
      "has taken a clear step forward in training this month",
      "has shown a great attitude in every session this month",
    ]);
    const next = fas[0] ? fas[0].title.toLowerCase() : "his individual plan";
    const availability =
      p.status === "injured"
        ? ` ${p.firstName} is currently injured and working through a return to play plan with our medical staff. He is in good spirits and doing his rehab well.`
        : p.growthPhase
          ? ` ${p.firstName} is growing quickly right now, so we have eased his training load for a few weeks to keep him healthy.`
          : "";
    return {
      playerId: p.id,
      month: isoIn(-15, today),
      status: p.team === "U16" && p.growthPhase ? "sent" : status,
      due: isoIn(status === "sent" ? -4 : rng.int(2, 9), today),
      summary: `${p.firstName} ${strength}. Coaches are pleased with his effort and how he works with teammates. Over the next few weeks the main focus is ${next}.${availability}`,
      coachName: headCoachOf(p.team).name,
    };
  });
}

function buildReminders(
  today: Date,
  players: Player[],
  sessions: Session[],
  compliance: ComplianceItem[],
  requirements: Requirement[],
  reports: ParentReport[],
  trips: Trip[],
  demoPlayerId: string,
  attendance: Attendance,
  alerts: PreventionAlert[],
): Reminder[] {
  const weekAgo = isoIn(-7, today);
  const todayIso = toIso(today);
  /** Only players who were present at a session in the last 7 days need a note. */
  const presentRecently = (p: Player) =>
    p.status !== "injured" &&
    sessions.some((s) => {
      if (s.team !== p.team || s.date < weekAgo || s.date >= todayIso || (s.type !== "training" && s.type !== "match")) return false;
      const mark = attendance[s.id]?.[p.id];
      return mark !== "excused" && mark !== "unexcused";
    });
  const out: Reminder[] = [];
  const push = (r: Omit<Reminder, "id" | "done">) => out.push({ ...r, id: `rem-${out.length}`, done: false });
  const coaches: RoleKey[] = ["headCoach", "assistantCoach"];

  for (const team of TEAMS) {
    const squad = players.filter((p) => p.team === team);
    if (squad.length === 0) continue;
    const lastSession = sessions
      .filter((s) => s.team === team && s.date < toIso(today) && (s.type === "training" || s.type === "match"))
      .sort((a, b) => (a.date < b.date ? 1 : -1))[0];
    if (lastSession && team === "U15") lastSession.logged = Math.min(lastSession.logged ?? 0, (lastSession.expected ?? 4) - 4);
    if (lastSession && (lastSession.logged ?? 0) < (lastSession.expected ?? 0)) {
      push({
        type: "sessionLog",
        roles: [...coaches, "director"],
        team,
        title: `Log notes for ${team} ${lastSession.type === "match" ? "match" : "training"}`,
        detail: `Logged ${lastSession.logged} of ${lastSession.expected} players. A 60 second voice note covers the rest.`,
        due: isoIn(0, today),
        href: "/log",
      });
    }
    squad
      .filter((p) => p.lastLoggedDaysAgo > 7 && presentRecently(p))
      .forEach((p) =>
        push({
          type: "notLogged7d",
          roles: [...coaches, ...(p.position === "GK" ? (["gkCoach"] as RoleKey[]) : []), ...(p.idpAssigned ? (["idp"] as RoleKey[]) : [])],
          team,
          playerId: p.id,
          title: `${p.name} has no notes in ${p.lastLoggedDaysAgo} days`,
          detail: "Present at training this week. Add one observation so his plan stays current.",
          due: isoIn(0, today),
          href: `/players/${p.id}`,
        }),
      );
    squad
      .filter((p) => {
        const l = p.wellness.slice(-3);
        return l.length > 0 && l.reduce((a, w) => a + w.soreness, 0) / l.length >= 4;
      })
      .forEach((p) =>
        push({
          type: "wellnessDrop",
          roles: ["performance", "medical", ...coaches],
          team,
          playerId: p.id,
          title: `Wellness drop: ${p.name}`,
          detail: "Soreness at 4 or higher for three days. Check in before training.",
          due: isoIn(0, today),
          href: "/health",
        }),
      );
    alerts
      .filter((a) => a.status === "open" && (a.reason === "growthRate" || a.reason === "loadSpike" || a.reason === "minutesJump") && squad.some((p) => p.id === a.playerId))
      .forEach((a) => {
        const p = squad.find((x) => x.id === a.playerId)!;
        push({
          type: "growthAlert",
          roles: ["performance", "medical"],
          team,
          playerId: p.id,
          title: `${a.severity === "high" ? "High: " : ""}${a.reason === "growthRate" ? "growth" : "load"} alert for ${p.name}`,
          detail: a.suggestion,
          due: isoIn(0, today),
          href: "/health",
        });
      });
    squad
      .filter((p) => p.planUpdatedDaysAgo >= 30)
      .forEach((p) =>
        push({
          type: "planReview",
          roles: ["headCoach", "director", ...(p.idpAssigned ? (["idp"] as RoleKey[]) : [])],
          team,
          playerId: p.id,
          title: `Plan review due: ${p.name}`,
          detail: `Development plan last updated ${p.planUpdatedDaysAgo} days ago.`,
          due: isoIn(3, today),
          href: `/players/${p.id}`,
        }),
      );
    const dueReports = reports.filter((r) => r.status !== "sent" && squad.some((p) => p.id === r.playerId));
    if (dueReports.length) {
      push({
        type: "parentReport",
        roles: ["headCoach", "director"],
        team,
        title: `${dueReports.length} ${team} parent reports to finish`,
        detail: "Monthly reports go to families at the end of the week.",
        due: dueReports.map((r) => r.due).sort()[0],
        href: "/reports",
      });
    }
  }

  const reqName = (id: string) => requirements.find((r) => r.id === id)?.name ?? "Requirement";
  compliance
    .filter((c) => c.status === "overdue")
    .slice(0, 14)
    .forEach((c) =>
      push({
        type: "complianceDue",
        roles: ["admin", "director"],
        team: c.team,
        title: `Overdue: ${reqName(c.requirementId)}`,
        detail: c.subjectName,
        due: c.due,
        href: "/compliance",
      }),
    );
  players
    .filter((p) => {
      const d = daysUntil18(p.birthDate);
      return d > 0 && d <= 60;
    })
    .forEach((p) =>
      push({
        type: "turning18",
        roles: ["admin", "director", "education"],
        team: p.team,
        playerId: p.id,
        title: `${p.name} turns 18 in ${daysUntil18(p.birthDate)} days`,
        detail: "SafeSport Core will be assigned automatically on his birthday.",
        due: isoIn(daysUntil18(p.birthDate), today),
        href: "/compliance",
      }),
    );

  // Education, scout, parent and player queues
  const trip = trips[0];
  if (trip) {
    push({
      type: "planReview",
      roles: ["education"],
      team: trip.team,
      title: `Missing work before travel: ${trip.workRequestsPending} teacher requests pending for the ${trip.team} trip`,
      detail: `${trip.classesMissed} classes missed across the squad. Chase packets before departure.`,
      due: isoIn(2, today),
      href: "/academics",
    });
    push({
      type: "complianceDue",
      roles: ["admin"],
      team: trip.team,
      title: `Finalize the ${trip.team} travel roster`,
      detail: `Away to ${trip.opponent}. Consent blockers must be cleared first.`,
      due: isoIn(2, today),
      href: "/travel",
    });
  }
  push({
    type: "planReview",
    roles: ["scout"],
    title: "Add notes from the weekend partner club matches",
    detail: "Three intake players were watched on Saturday.",
    due: isoIn(1, today),
    href: "/pipeline",
  });
  const demo = players.find((p) => p.id === demoPlayerId);
  if (demo) {
    push({
      type: "parentReport",
      roles: ["parent"],
      playerId: demo.id,
      title: `${demo.firstName}'s monthly report is ready`,
      detail: "Read the summary and message the coach with any questions.",
      due: isoIn(0, today),
      href: `/report/${demo.id}`,
    });
    const demoTrip = trips.find((t) => t.team === demo.team);
    if (demoTrip) {
      const trip = demoTrip;
      push({
        type: "complianceDue",
        roles: ["parent"],
        playerId: demo.id,
        title: `Consent forms for the ${trip.venue} trip`,
        detail: `Travel and medical consent is on file. Departure ${trip.departTime}.`,
        due: trip.date,
        href: `/report/${demo.id}`,
      });
    }
    push({
      type: "wellnessDrop",
      roles: ["player"],
      playerId: demo.id,
      title: "Daily wellness check-in",
      detail: "Sleep, soreness and mood. Takes 20 seconds.",
      due: isoIn(0, today),
      href: "/checkin",
    });
    push({
      type: "planReview",
      roles: ["player"],
      playerId: demo.id,
      title: "New clip added to your goals",
      detail: "Your coach linked a clip to one of your focus areas.",
      due: isoIn(0, today),
      href: `/players/${demo.id}`,
    });
  }
  return out.sort((a, b) => (a.due < b.due ? -1 : 1));
}

/* ------------------------------------------------------------------ */
/* Entry point                                                         */
/* ------------------------------------------------------------------ */

export function buildDataset(today: Date, roster?: ImportedRow[]): Dataset {
  const imported = !!roster && roster.length > 0;
  const seeds = imported ? importedSeeds(roster!) : sampleSeeds();
  const players = buildPlayers(today, seeds.length ? seeds : sampleSeeds(), imported && seeds.length > 0);

  const demo =
    players.find((p) => p.hero) ??
    players.find((p) => p.team === "U16" && p.position === "CM" && p.growthPhase) ??
    players.find((p) => p.team === "U16" && p.growthPhase) ??
    players.find((p) => p.team === "U16") ??
    players[0];

  const requirements = SEED_REQUIREMENTS.map((r) => ({ ...r, blocks: [...r.blocks] }));
  const injuries = buildInjuries(today, players);
  const focusAreas = buildFocusAreas(players);
  const clips = buildClips(today, players, focusAreas);
  const complianceItems = buildCompliance(today, players, requirements, imported);
  const reports = buildReports(today, players, focusAreas);
  const trips = buildTrips(today, players);
  const matches = buildMatches(today, players, clips);
  const sessions = buildSessions(today, players, matches, trips);
  const attendance = buildAttendance(players, sessions, toIso(today));
  const alerts = buildAlerts(today, players);
  const academics = buildAcademics(players);
  const trainingItems = [...buildTrainingItems(players, focusAreas, injuries), ...(demo.hero ? heroTrainingItems(today) : [])];

  const welfareCheckins = buildWelfare(today, players);
  const reminders = buildReminders(today, players, sessions, complianceItems, requirements, reports, trips, demo.id, attendance, alerts);
  welfareCheckins
    .filter((w) => w.followUp)
    .forEach((w, i) => {
      const p = players.find((x) => x.id === w.playerId)!;
      reminders.push({
        id: `rem-welfare-${i}`,
        type: "planReview",
        roles: ["psychologist", "education"],
        team: p.team,
        playerId: p.id,
        title: `Welfare follow-up: ${p.name}`,
        detail: "Routine follow-up check-in scheduled.",
        due: w.followUp!,
        href: `/players/${p.id}?tab=welfare`,
        done: false,
      });
    });
  reminders.sort((a, b) => (a.due < b.due ? -1 : 1));

  return {
    generatedFor: toIso(today),
    demoPlayerId: demo.id,
    importedRoster: imported && seeds.length > 0,
    staff: STAFF,
    players,
    injuries,
    alerts,
    observations: buildObservations(today, players),
    focusAreas,
    clips,
    trainingItems,
    approvedWeeklyLists: [],
    requirements,
    complianceItems,
    trips,
    sessions,
    depth: buildDepth(players),
    academics,
    timetable: TIMETABLE,
    ...buildPipeline(today, players, injuries),
    reminders,
    reports,
    principles: SEED_PRINCIPLES.map((p) => ({ ...p })),
    curriculum: seedCurriculum(),
    attendance,
    matches,
    ...buildProgression(today, players, academics),
    welfareCheckins,
  };
}

export { EDUCATION };
