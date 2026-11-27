import type { Corner, Dataset, Player, RoleKey, TeamKey } from "@/data/types";

export interface RoleDef {
  key: RoleKey;
  label: string;
  /** Staff id of the persona used when viewing as this role */
  staffId?: string;
  /** Own team for team-scoped roles */
  team?: TeamKey;
  adds: string;
  sees: string;
  approves: string;
}

/** Order used in the "View as" switcher. Mirrors the permissions matrix in the README. */
export const ROLES: RoleDef[] = [
  { key: "director", label: "Academy Director", staffId: "s-perez", adds: "Pathway notes", sees: "Everything", approves: "Plans, staff access" },
  { key: "headCoach", label: "Head Coach", staffId: "s-covino", team: "U15", adds: "Everything for own team", sees: "Full profiles, own team", approves: "Final weekly training list, depth chart" },
  { key: "assistantCoach", label: "Assistant Coach", staffId: "s-mcilroy", team: "U15", adds: "Technical, tactical, psychological", sees: "Full profiles, own team", approves: "No" },
  { key: "gkCoach", label: "Goalkeeper Coach", staffId: "s-schultze", adds: "GK items, GKs only", sees: "GK profiles, all teams", approves: "GK focus areas" },
  { key: "performance", label: "Performance Coach", staffId: "s-miller", adds: "Load, growth, wellness", sees: "Full profiles", approves: "Load limits (override training items)" },
  { key: "idp", label: "IDP Coach", staffId: "s-sample-idp", adds: "Individual session goals", sees: "Assigned players", approves: "Own IDP plans" },
  { key: "medical", label: "Medical", staffId: "s-franklin", adds: "Injuries, return to play", sees: "Full medical", approves: "Return-to-play stages" },
  { key: "education", label: "Player Welfare and Education", staffId: "s-lathan", adds: "Academics, welfare notes", sees: "Grades, all players", approves: "Academic support plans" },
  { key: "psychologist", label: "Psychologist", staffId: "s-lazaro", adds: "Welfare check-ins", sees: "Welfare notes, all players", approves: "Welfare follow-ups" },
  { key: "admin", label: "Admin", staffId: "s-fouch", adds: "Compliance items", sees: "Compliance, travel", approves: "Requirement rules" },
  { key: "scout", label: "Scout", staffId: "s-lynch", adds: "Pipeline notes", sees: "Pipeline", approves: "No" },
  { key: "parent", label: "Parent", adds: "Nothing", sees: "Own child: report, status only", approves: "No" },
  { key: "player", label: "Player", adds: "Wellness check-in", sees: "Own goals and clips", approves: "No" },
];

export const ROLE_BY_KEY = Object.fromEntries(ROLES.map((r) => [r.key, r])) as Record<RoleKey, RoleDef>;

export type Cap =
  | "viewFullProfile" // development plan, observations, film
  | "viewMedicalDetail" // injury detail, load, growth, wellness numbers
  | "viewGrades" // GPA and grade detail
  | "viewAcademicStatus" // on track / needs support only
  | "viewComplianceDetail"
  | "addObservation"
  | "addTrainingItem"
  | "approveTrainingList"
  | "editDepthChart"
  | "publishDepthChart"
  | "setLoadLimits"
  | "logInjury"
  | "advanceRtp"
  | "approveAlerts"
  | "manageCompliance"
  | "editRequirements"
  | "manageTravel"
  | "viewPipeline"
  | "addPipelineNote"
  | "requestTrial"
  | "approvePlans"
  | "approveAcademicPlans"
  | "wellnessCheckin"
  | "importRoster"
  | "linkClip"
  | "viewStaffCoverage"
  | "viewWelfare" // welfare check-in notes
  | "addWelfare"
  | "editMethodology"
  | "markAttendance"
  | "editMatchReport";

const CAPS: Record<RoleKey, Cap[]> = {
  director: [
    "viewFullProfile", "viewMedicalDetail", "viewGrades", "viewAcademicStatus", "viewComplianceDetail", "addObservation",
    "addTrainingItem", "manageCompliance", "manageTravel", "viewPipeline", "addPipelineNote", "requestTrial", "approvePlans",
    "importRoster", "linkClip", "viewStaffCoverage", "editRequirements", "viewWelfare", "editMethodology", "markAttendance",
  ],
  headCoach: [
    "viewFullProfile", "viewAcademicStatus", "addObservation", "addTrainingItem", "approveTrainingList", "editDepthChart",
    "publishDepthChart", "manageTravel", "linkClip", "markAttendance", "editMatchReport",
  ],
  assistantCoach: ["viewFullProfile", "viewAcademicStatus", "addObservation", "addTrainingItem", "linkClip", "markAttendance"],
  gkCoach: ["viewFullProfile", "viewAcademicStatus", "addObservation", "addTrainingItem", "approvePlans", "linkClip"],
  performance: ["viewFullProfile", "viewMedicalDetail", "viewAcademicStatus", "addObservation", "addTrainingItem", "setLoadLimits", "approveAlerts"],
  idp: ["viewFullProfile", "viewAcademicStatus", "addObservation", "addTrainingItem", "approvePlans", "linkClip"],
  medical: ["viewMedicalDetail", "addTrainingItem", "logInjury", "advanceRtp", "approveAlerts"],
  education: ["viewGrades", "viewAcademicStatus", "approveAcademicPlans", "addObservation", "viewWelfare", "addWelfare"],
  psychologist: ["viewAcademicStatus", "addObservation", "viewWelfare", "addWelfare"],
  admin: ["viewComplianceDetail", "manageCompliance", "editRequirements", "manageTravel", "importRoster"],
  scout: ["viewPipeline", "addPipelineNote"],
  parent: ["viewAcademicStatus"],
  player: ["wellnessCheckin"],
};

export function can(role: RoleKey, cap: Cap): boolean {
  return CAPS[role].includes(cap);
}

/** Corners a role may add items or observations for. Empty means the role cannot add. */
export function allowedCorners(role: RoleKey): Corner[] {
  switch (role) {
    case "headCoach":
    case "director":
      return ["technical", "tactical", "physical", "psychological"];
    case "assistantCoach":
      return ["technical", "tactical", "psychological"];
    case "gkCoach":
    case "idp":
      return ["technical", "tactical"];
    case "performance":
    case "medical":
      return ["physical"];
    case "education":
    case "psychologist":
      return ["psychological"];
    default:
      return [];
  }
}

/** Roles that only ever work with one team. The team switcher is locked for them. */
export function lockedTeam(role: RoleKey, db: Dataset): TeamKey | null {
  const def = ROLE_BY_KEY[role];
  if (def.team) return def.team;
  if (role === "parent" || role === "player") return db.players.find((p) => p.id === db.demoPlayerId)?.team ?? null;
  return null;
}

/** Players this role is allowed to see at all (before the team switcher is applied). */
export function playersForRole(role: RoleKey, db: Dataset): Player[] {
  const def = ROLE_BY_KEY[role];
  switch (role) {
    case "headCoach":
    case "assistantCoach":
      return db.players.filter((p) => p.team === def.team || p.playingUpTo === def.team);
    case "gkCoach":
      return db.players.filter((p) => p.position === "GK");
    case "idp":
      return db.players.filter((p) => p.idpAssigned);
    case "scout":
      return [];
    case "parent":
    case "player":
      return db.players.filter((p) => p.id === db.demoPlayerId);
    default:
      return db.players;
  }
}

export function canSeePlayer(role: RoleKey, db: Dataset, playerId: string): boolean {
  return playersForRole(role, db).some((p) => p.id === playerId);
}

export interface NavItem {
  href: string;
  label: string;
  icon: string;
}

const NAV: Record<string, NavItem> = {
  dashboard: { href: "/", label: "Dashboard", icon: "LayoutDashboard" },
  players: { href: "/players", label: "Players", icon: "Users" },
  methodology: { href: "/methodology", label: "Methodology", icon: "BookOpen" },
  calendar: { href: "/calendar", label: "Calendar", icon: "CalendarDays" },
  matches: { href: "/matches", label: "Matches", icon: "Trophy" },
  progression: { href: "/progression", label: "Progression", icon: "TrendingUp" },
  pilot: { href: "/pilot", label: "Possible pilot", icon: "Rocket" },
  log: { href: "/log", label: "Voice note", icon: "Mic" },
  staffBoard: { href: "/staff-board", label: "Staff board", icon: "ClipboardList" },
  film: { href: "/film", label: "Film", icon: "Film" },
  depth: { href: "/depth-chart", label: "Depth chart", icon: "Network" },
  travel: { href: "/travel", label: "Travel", icon: "Bus" },
  health: { href: "/health", label: "Health and load", icon: "HeartPulse" },
  compliance: { href: "/compliance", label: "Compliance", icon: "ShieldCheck" },
  academics: { href: "/academics", label: "Academics", icon: "GraduationCap" },
  pipeline: { href: "/pipeline", label: "Pipeline", icon: "GitBranch" },
  reports: { href: "/reports", label: "Reports", icon: "FileText" },
  reminders: { href: "/reminders", label: "Reminders", icon: "Bell" },
  wellness: { href: "/checkin", label: "Daily check-in", icon: "Activity" },
  settings: { href: "/settings", label: "Settings", icon: "Settings" },
};

const NAV_BY_ROLE: Record<RoleKey, string[]> = {
  director: ["dashboard", "methodology", "calendar", "players", "log", "staffBoard", "film", "depth", "matches", "progression", "travel", "health", "compliance", "academics", "pipeline", "reports", "reminders", "pilot", "settings"],
  headCoach: ["dashboard", "methodology", "calendar", "players", "log", "staffBoard", "film", "depth", "matches", "progression", "travel", "health", "academics", "reports", "reminders", "settings"],
  assistantCoach: ["dashboard", "methodology", "calendar", "players", "log", "staffBoard", "film", "depth", "matches", "health", "academics", "reminders", "settings"],
  gkCoach: ["dashboard", "methodology", "calendar", "players", "log", "staffBoard", "film", "matches", "health", "reminders", "settings"],
  performance: ["dashboard", "methodology", "calendar", "players", "staffBoard", "depth", "matches", "health", "reminders", "settings"],
  idp: ["dashboard", "methodology", "calendar", "players", "log", "staffBoard", "film", "reminders", "settings"],
  medical: ["dashboard", "calendar", "players", "staffBoard", "health", "travel", "reminders", "settings"],
  education: ["dashboard", "calendar", "players", "academics", "progression", "travel", "reminders", "settings"],
  psychologist: ["dashboard", "calendar", "players", "reminders", "settings"],
  admin: ["dashboard", "calendar", "compliance", "travel", "reminders", "settings"],
  scout: ["dashboard", "pipeline", "progression", "reminders", "settings"],
  parent: ["dashboard", "reports", "reminders"],
  player: ["dashboard", "players", "film", "wellness", "reminders"],
};

/** Sidebar sections, in order. Dashboard is pinned above them. Empty sections are dropped per role. */
const NAV_GROUPS: { id: string; label: string; keys: string[] }[] = [
  { id: "overview", label: "Overview", keys: ["calendar", "reminders", "reports"] },
  { id: "players", label: "Players", keys: ["players", "progression", "depth", "pipeline"] },
  { id: "coaching", label: "Coaching", keys: ["methodology", "log", "staffBoard", "film", "matches"] },
  { id: "care", label: "Health and school", keys: ["health", "wellness", "academics"] },
  { id: "admin", label: "Admin", keys: ["travel", "compliance", "pilot", "settings"] },
];

export interface NavGroup {
  id: string;
  label: string;
  items: NavItem[];
}

/**
 * The sidebar for a role: Dashboard pinned first, then the role's pages by section.
 * Roles with only a handful of pages (for example Parent, Player, Medical, Admin) get one flat list.
 */
export function navGroupsFor(role: RoleKey, db?: Dataset): { pinned: NavItem[]; groups: NavGroup[] } {
  const keys = NAV_BY_ROLE[role];
  const all = navFor(role, db);
  const item = (k: string) => all[keys.indexOf(k)];
  const rest = keys.filter((k) => k !== "dashboard");
  if (rest.length <= 8) return { pinned: all, groups: [] };
  const groups = NAV_GROUPS.map((g) => ({ id: g.id, label: g.label, items: g.keys.filter((k) => rest.includes(k)).map(item) })).filter((g) => g.items.length);
  const grouped = new Set(NAV_GROUPS.flatMap((g) => g.keys));
  return { pinned: keys.filter((k) => k === "dashboard" || !grouped.has(k)).map(item), groups };
}

/** The 5 items shown in the mobile bottom tab bar, in order. Everything else sits under "More". */
export function tabBarFor(role: RoleKey, db?: Dataset): NavItem[] {
  const all = navFor(role, db);
  const preferred = ["/", "/log", "/calendar", "/players", "/reminders", "/checkin", "/health", "/compliance", "/academics", "/pipeline", "/travel"];
  const picked: NavItem[] = [];
  for (const href of preferred) {
    const item = all.find((n) => n.href === href || (href === "/players" && n.href.startsWith("/players/")));
    if (item && picked.length < 5 && !picked.includes(item)) picked.push(item);
  }
  for (const item of all) if (picked.length < 5 && !picked.includes(item)) picked.push(item);
  return picked;
}

export function navFor(role: RoleKey, db?: Dataset): NavItem[] {
  return NAV_BY_ROLE[role].map((k) => {
    const item = NAV[k];
    if (db && role === "parent" && k === "reports") return { ...item, href: `/report/${db.demoPlayerId}`, label: "Monthly report" };
    if (db && role === "player" && k === "players") return { ...item, href: `/players/${db.demoPlayerId}`, label: "My goals" };
    if (role === "player" && k === "film") return { ...item, label: "My clips" };
    return item;
  });
}

/** Every page in the demo. Anything else is a "Page not found", whatever the role. */
const STATIC_ROUTES = new Set([
  "/", "/methodology", "/calendar", "/players", "/log", "/staff-board", "/film", "/depth-chart", "/matches", "/progression", "/travel",
  "/health", "/reminders", "/compliance", "/academics", "/pipeline", "/reports", "/checkin", "/privacy", "/pilot", "/settings", "/settings/import",
]);

/** True when the path is a real page: a static route, or a player profile or parent report (one segment after the base). */
export function isKnownRoute(pathname: string): boolean {
  const path = pathname.length > 1 ? pathname.replace(/\/+$/, "") : pathname;
  if (STATIC_ROUTES.has(path)) return true;
  return /^\/(players|report)\/[^/]+$/.test(path);
}

/** True when the role may open a route. Used by the shell to show a "No access" state. */
export function canOpen(role: RoleKey, pathname: string, db: Dataset): boolean {
  if (pathname === "/" || pathname === "/privacy" || pathname === "/pilot") return true;
  const allowed = navFor(role, db).map((n) => n.href);
  const base = "/" + pathname.split("/")[1];
  if (base === "/report") {
    if (role === "parent") return pathname === `/report/${db.demoPlayerId}`;
    return (role === "headCoach" || role === "director") && canSeePlayer(role, db, pathname.split("/")[2]);
  }
  if (base === "/players" && pathname !== "/players") {
    const id = pathname.split("/")[2];
    if (role === "player") return id === db.demoPlayerId;
    return allowed.includes("/players") && canSeePlayer(role, db, id);
  }
  if (base === "/settings") return allowed.includes("/settings") && (pathname !== "/settings/import" || can(role, "importRoster"));
  return allowed.some((h) => h === base || h.startsWith(base + "/"));
}
