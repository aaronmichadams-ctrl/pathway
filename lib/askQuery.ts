import type { Position, TeamKey } from "@/data/types";

/**
 * Query parser for "Ask Promesa". Pure text handling, no data access and no AI call:
 * it pulls the answer type, team, position and player filters out of a typed question.
 * Kept free of runtime imports so it can be unit tested with `npm test`.
 */

export type AskIntent =
  | "notes"
  | "depth"
  | "growth"
  | "consent"
  | "transition"
  | "academics"
  | "injuries"
  | "plans"
  | "focus"
  | "compliance";

export interface NamedPlayer {
  id: string;
  name: string;
  firstName: string;
  lastName: string;
}

export interface ParsedQuery {
  intent: AskIntent | null;
  /** Age groups named in the question, in the order of the academy's teams */
  teams: TeamKey[];
  /** Age groups named in the question that the academy does not have, for example "U17" */
  unknownTeams: string[];
  positions: Position[];
  /** How the position filter was worded, for the summary line ("goalkeepers", "left backs") */
  positionLabel: string | null;
  /** Singular form of the same wording ("goalkeeper"), when one exists */
  positionLabelSingular: string | null;
  playerIds: string[];
  /** Look-back window in days for note and plan questions, when the question names one */
  windowDays: number | null;
  /** Academic questions: true when the question is about missing or late work */
  missingWork: boolean;
  /** True when the question is tied to the next trip ("before the next trip", "traveling") */
  trip: boolean;
}

const TEAM_KEYS: TeamKey[] = ["U13", "U14", "U15", "U16", "U18"];
const POSITION_ORDER: Position[] = ["GK", "CB", "LB", "RB", "CDM", "CM", "CAM", "LW", "RW", "ST"];

interface PositionRule {
  re: RegExp;
  positions: Position[];
  label: [singular: string, plural: string];
}

// Longer phrases first, so "left back" is not read as a generic "back".
const POSITION_RULES: PositionRule[] = [
  { re: /\b(gks?|goal[\s-]?keepers?|keepers?|goalies?)\b/, positions: ["GK"], label: ["goalkeeper", "goalkeepers"] },
  { re: /\b(cbs?|cent(?:er|re|ral)[\s-]?(?:backs?|halves|half|defenders?))\b/, positions: ["CB"], label: ["center back", "center backs"] },
  { re: /\b(lbs?|left[\s-]?(?:backs?|fullbacks?|full[\s-]backs?))\b/, positions: ["LB"], label: ["left back", "left backs"] },
  { re: /\b(rbs?|right[\s-]?(?:backs?|fullbacks?|full[\s-]backs?))\b/, positions: ["RB"], label: ["right back", "right backs"] },
  { re: /\b(full[\s-]?backs?)\b/, positions: ["LB", "RB"], label: ["fullback", "fullbacks"] },
  { re: /\b(cdms?|dms?|(?:defensive|holding)[\s-]?mid(?:fielder)?s?|number 6s?|no\.? ?6s?)\b/, positions: ["CDM"], label: ["defensive midfielder", "defensive midfielders"] },
  { re: /\b(cams?|attacking[\s-]?mid(?:fielder)?s?|number 10s?|no\.? ?10s?)\b/, positions: ["CAM"], label: ["attacking midfielder", "attacking midfielders"] },
  { re: /\b((?<!\d\s?)cms?|cent(?:er|re|ral)[\s-]?mid(?:fielder)?s?|number 8s?|no\.? ?8s?)\b/, positions: ["CM"], label: ["central midfielder", "central midfielders"] },
  { re: /\b(lws?|left[\s-]?wing(?:er)?s?)\b/, positions: ["LW"], label: ["left winger", "left wingers"] },
  { re: /\b(rws?|right[\s-]?wing(?:er)?s?)\b/, positions: ["RW"], label: ["right winger", "right wingers"] },
  { re: /\b(wingers?|wide players?)\b/, positions: ["LW", "RW"], label: ["winger", "wingers"] },
  { re: /\b(st|strikers?|cent(?:er|re)[\s-]?forwards?|number 9s?|no\.? ?9s?)\b/, positions: ["ST"], label: ["striker", "strikers"] },
  { re: /\b(defenders?|back (?:line|four))\b/, positions: ["CB", "LB", "RB"], label: ["defender", "defenders"] },
  { re: /\b(midfielders?|midfield)\b/, positions: ["CDM", "CM", "CAM"], label: ["midfielder", "midfielders"] },
  { re: /\b(attackers?|forwards)\b/, positions: ["LW", "RW", "ST"], label: ["attacker", "attackers"] },
];

/** First names in the sample pool that are also everyday words. They only count as a name when capitalised mid-sentence. */
const AMBIGUOUS_NAMES = new Set(["ty", "cruz", "mason", "carter", "kai", "finn", "trey", "hale", "finch", "vance", "brooks", "greer", "yates", "draper", "sterling", "will", "may", "mark", "grant", "chase", "miles", "max", "cole", "hunter", "drew", "april", "june", "august", "rose", "frank", "bill", "art", "sandy", "dean"]);

function esc(s: string) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export function parseTeams(text: string): { teams: TeamKey[]; unknownTeams: string[] } {
  const t = text.toLowerCase();
  const found = new Set<string>();
  // "U16", "u-16", "U 16s", "under 16", "under-16s", and lists such as "U16 and 18s" or "U15/U16".
  const re = /\b(?:u|under)[\s-]?(\d{1,2})(?:['’]?s)?\b((?:\s*(?:,|\/|&|and|or)\s*(?:the\s+)?(?:(?:u|under)[\s-]?)?\d{1,2}(?:['’]?s)?\b)*)/g;
  for (const m of t.matchAll(re)) {
    found.add(m[1]);
    for (const extra of m[2].matchAll(/\d{1,2}/g)) found.add(extra[0]);
  }
  const keys = [...found].map((n) => `U${n}`);
  return {
    teams: TEAM_KEYS.filter((k) => keys.includes(k)),
    unknownTeams: keys.filter((k) => !TEAM_KEYS.includes(k as TeamKey)).sort(),
  };
}

export function parsePositions(text: string): { positions: Position[]; label: string | null; singular: string | null } {
  let t = ` ${text.toLowerCase()} `;
  const hit = new Set<Position>();
  const labels: string[] = [];
  const singulars: string[] = [];
  for (const rule of POSITION_RULES) {
    if (!rule.re.test(t)) continue;
    rule.positions.forEach((p) => hit.add(p));
    labels.push(rule.label[1]);
    singulars.push(rule.label[0]);
    // Blank out the match so a broader rule does not fire on the same words.
    t = t.replace(new RegExp(rule.re.source, "g"), " ");
  }
  const positions = POSITION_ORDER.filter((p) => hit.has(p));
  const label = labels.length === 0 ? null : labels.length === 1 ? labels[0] : `${labels.slice(0, -1).join(", ")} and ${labels[labels.length - 1]}`;
  return { positions, label, singular: singulars.length === 1 ? singulars[0] : label };
}

/** Players named in the question: full name first, then a last or first name on its own. */
export function parsePlayers(text: string, players: NamedPlayer[]): string[] {
  const lower = text.toLowerCase();
  const full = players.filter((p) => new RegExp(`\\b${esc(p.name.toLowerCase())}(?:['’]s)?\\b`).test(lower));
  if (full.length) return full.map((p) => p.id);

  const tokens = new Map<string, boolean>(); // token -> written with a capital letter away from the sentence start
  const words = [...text.matchAll(/[A-Za-zÀ-ÿ]+(?:['’]s)?/g)];
  words.forEach((m, i) => {
    const raw = m[0].replace(/['’]s$/i, "");
    const cap = /^[A-ZÀ-Þ]/.test(raw) && i > 0 && !/[.?!]\s*$/.test(text.slice(0, m.index));
    tokens.set(raw.toLowerCase(), (tokens.get(raw.toLowerCase()) ?? false) || cap);
  });
  const usable = (name: string) => {
    const key = name.toLowerCase();
    if (key.length < 2 || !tokens.has(key)) return false;
    return AMBIGUOUS_NAMES.has(key) ? tokens.get(key) === true : true;
  };
  const byLast = players.filter((p) => usable(p.lastName));
  if (byLast.length) return byLast.map((p) => p.id);
  return players.filter((p) => usable(p.firstName)).map((p) => p.id);
}

const NUMBER_WORDS: Record<string, number> = { a: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, couple: 2 };

export function parseWindowDays(text: string): number | null {
  const t = text.toLowerCase();
  const m = t.match(/\b(\d+|a|one|two|three|four|five|six|couple(?: of)?)\s+(day|week|month)s?\b/);
  if (m) {
    const n = /^\d+$/.test(m[1]) ? Number(m[1]) : NUMBER_WORDS[m[1].replace(" of", "")] ?? 1;
    return n * (m[2] === "day" ? 1 : m[2] === "week" ? 7 : 30);
  }
  if (/\b(this|last|past) week\b|\bweekly\b|\b(in|for) a week\b/.test(t)) return 7;
  if (/\bfortnight\b/.test(t)) return 14;
  if (/\b(this|last|past) month\b/.test(t)) return 30;
  return null;
}

export function parseIntent(text: string, hasPosition: boolean): AskIntent | null {
  const t = text.toLowerCase();
  const has = (re: RegExp) => re.test(t);
  if (has(/\bconsent\b|permission slips?/)) return "consent";
  if (has(/\btransition\b|counter[\s-]?press/)) return "transition";
  if (has(/\bplans?\b|\bidps?\b/) && has(/out[\s-]of[\s-]date|outdated|stale|overdue|behind|expired|\bold\b|not (?:been )?(?:updated|reviewed)|need(?:s|ing)? (?:a |an )?(?:review|update|updating|reviewing)|due for (?:a )?review|haven'?t been (?:updated|reviewed)|up[\s-]to[\s-]date|current/)) return "plans";
  if (has(/\bfocus(?:es)?\b|focus areas?|working on|work[\s-]ons?|development (?:plan|goals?)|\bidps?\b|\bgoals for\b|\bplans?\b/)) return "focus";
  if (has(/\binjur|\bhurt\b|\brehab\b|return[\s-]to[\s-]play|\brtp\b|sidelined|unavailable|\bout (?:injured|with|for)\b|medical (?:room|list)|treatment/)) return "injuries";
  if (has(/\bgrowth\b|\bgrowing\b|\bgrew\b|growth spurt|\bphv\b/)) return "growth";
  if (has(/academic|\bschool|\bgrades?\b|\bgpa\b|homework|assignments?|coursework|school ?work|study hall|\bstudy\b|\bstudies\b|\bclass(?:es)?\b|missing work/)) return "academics";
  if (has(/\bnotes?\b|\blogged\b|\blogging\b|\blogs?\b|observations?|written up|feedback|\bseen\b/)) return "notes";
  if (has(/compliance|background checks?|safesport|registration|paperwork|\bforms?\b|\bwaivers?\b|physicals?\b|\bexpir|\boverdue\b/)) return "compliance";
  if (hasPosition && has(/\bthin\b|\bdepth\b|\bcover\b|\bshort\b|\blight\b|\boptions?\b|how many|\bdeep\b/)) return "depth";
  if (has(/\bthin\b|\bdepth\b/)) return "depth";
  return null;
}

export function parseQuery(text: string, players: NamedPlayer[] = []): ParsedQuery {
  const { teams, unknownTeams } = parseTeams(text);
  const { positions, label, singular } = parsePositions(text);
  const t = text.toLowerCase();
  return {
    intent: text.trim().length < 3 ? null : parseIntent(text, positions.length > 0),
    teams,
    unknownTeams,
    positions,
    positionLabel: label,
    positionLabelSingular: singular,
    playerIds: parsePlayers(text, players),
    windowDays: parseWindowDays(text),
    missingWork: /\bmissing\b|\blate\b|\bbehind\b|\boutstanding\b|\boverdue\b|not (?:handed|turned) in/.test(t),
    trip: /\btrips?\b|\btravel(?:ing|ling|s)?\b|\baway\b|\bweekend\b/.test(t),
  };
}
