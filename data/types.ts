export type TeamKey = "U13" | "U14" | "U15" | "U16" | "U18";
export const TEAMS: TeamKey[] = ["U13", "U14", "U15", "U16", "U18"];

export type Position = "GK" | "CB" | "LB" | "RB" | "CDM" | "CM" | "CAM" | "LW" | "RW" | "ST";
export const POSITIONS: Position[] = ["GK", "CB", "LB", "RB", "CDM", "CM", "CAM", "LW", "RW", "ST"];
export type Line = "GK" | "DEF" | "MID" | "ATT";

export const LINE_OF: Record<Position, Line> = {
  GK: "GK",
  CB: "DEF",
  LB: "DEF",
  RB: "DEF",
  CDM: "MID",
  CM: "MID",
  CAM: "MID",
  LW: "ATT",
  RW: "ATT",
  ST: "ATT",
};

export type Corner = "technical" | "tactical" | "physical" | "psychological";
export const CORNERS: Corner[] = ["technical", "tactical", "physical", "psychological"];

export type RoleKey =
  | "director"
  | "headCoach"
  | "assistantCoach"
  | "gkCoach"
  | "performance"
  | "idp"
  | "medical"
  | "education"
  | "psychologist"
  | "admin"
  | "scout"
  | "parent"
  | "player";

export type StaffGroup =
  | "Administration"
  | "Coaching"
  | "Goalkeeping"
  | "Performance"
  | "Medical"
  | "Scouting"
  | "Support";

export interface Staff {
  id: string;
  name: string;
  title: string;
  group: StaffGroup;
  role: RoleKey;
  team?: TeamKey;
  /** Fictional record. Only sample staff may carry overdue or negative items. */
  sample?: boolean;
}

export type PlayerStatus = "available" | "injured" | "modified" | "capped";

export interface Measure {
  /** ISO date of the monthly measurement */
  date: string;
  heightCm: number;
  weightKg: number;
}

export interface LoadWeek {
  /** ISO date of the Monday starting the week */
  weekOf: string;
  minutes: number;
  /** True when load was deliberately reduced for a growth phase */
  reduced: boolean;
}

export interface WellnessEntry {
  date: string;
  sleep: number;
  soreness: number;
  mood: number;
  /** Added by the player check-in at /checkin */
  energy?: number;
  note?: string;
}

export interface Player {
  id: string;
  name: string;
  firstName: string;
  lastName: string;
  team: TeamKey;
  position: Position;
  line: Line;
  number: number;
  foot: "Right" | "Left" | "Both";
  birthDate: string;
  birthQuarter: 1 | 2 | 3 | 4;
  school: string;
  schoolSource: "ais" | "online" | "other";
  grade: number;
  guardianName: string;
  guardianEmail: string;
  status: PlayerStatus;
  /** Rapid growth detected; training load is reduced */
  growthPhase: boolean;
  growthRateCmPerMonth: number;
  /** Set when a younger player is training and playing with an older team */
  playingUpTo?: TeamKey;
  /** Match minutes cap for this week when status is "capped" */
  minutesCap?: number;
  measures: Measure[];
  load: LoadWeek[];
  wellness: WellnessEntry[];
  idpAssigned: boolean;
  lastLoggedDaysAgo: number;
  planUpdatedDaysAgo: number;
  attendancePct: number;
  /** The fixed storyline player (Marcus Reed). His data is hand-written, not random. */
  hero?: boolean;
  /** True when loaded through the roster import */
  imported?: boolean;
}

export type RtpStage = 0 | 1 | 2 | 3;
export const RTP_STAGES = ["Rehab", "Modified training", "Full training", "Match ready"] as const;

export interface Injury {
  id: string;
  playerId: string;
  bodyArea: string;
  mechanism: string;
  date: string;
  estimatedReturn: string;
  stage: RtpStage;
  loggedBy: string;
  active: boolean;
}

export type AlertReason = "growthRate" | "loadSpike" | "wellnessTrend" | "previousInjury" | "minutesJump";
export const ALERT_REASON_LABEL: Record<AlertReason, string> = {
  growthRate: "Growth rate",
  loadSpike: "Load spike",
  wellnessTrend: "Wellness trend",
  previousInjury: "Previous injury",
  minutesJump: "Minutes jump",
};

export interface PreventionAlert {
  id: string;
  playerId: string;
  reason: AlertReason;
  detail: string;
  suggestion: string;
  date: string;
  status: "open" | "approved" | "dismissed";
  severity?: "high" | "medium";
  /** When set, approving the alert caps the player's match minutes */
  capMinutes?: number;
}

export type ObservationSource = "voice" | "video" | "wellness" | "session";
export const SOURCE_LABEL: Record<ObservationSource, string> = {
  voice: "Voice note",
  video: "Match video",
  wellness: "Wellness check",
  session: "Session",
};

export interface Observation {
  id: string;
  playerId: string;
  authorId: string;
  authorName: string;
  authorRole: string;
  corner: Corner;
  source: ObservationSource;
  sentiment: "positive" | "focus";
  text: string;
  date: string;
  /** Optional link to a methodology principle */
  principleId?: string;
}

export interface FocusArea {
  id: string;
  playerId: string;
  corner: Corner;
  title: string;
  drill: string;
  ownerId: string;
  ownerName: string;
  progress: number;
  principleId?: string;
  /** Plan approval by the Academy Director or IDP coach */
  approved: boolean;
}

export type ClipSource = "Hudl" | "Veo" | "Sport Session Planner" | "Upload";

export interface Clip {
  id: string;
  team: TeamKey;
  playerIds: string[];
  title: string;
  source: ClipSource;
  duration: string;
  timestamp: string;
  date: string;
  tags: string[];
  url?: string;
  focusAreaId?: string;
}

export interface TrainingItem {
  id: string;
  playerId: string;
  raisedById: string;
  raisedByName: string;
  role: RoleKey;
  corner: Corner;
  priority: "high" | "medium" | "low";
  note: string;
  clipId?: string;
  principleId?: string;
  /** Load or medical limit. Constraints override training items. */
  constraint: boolean;
  approved: boolean;
}

export type ComplianceGroup = "players" | "parents" | "staff";
export type Blocks = "travel" | "training" | "match";

export interface Requirement {
  id: string;
  name: string;
  group: ComplianceGroup;
  appliesTo: string;
  ageCondition: "all" | "18plus";
  renewalMonths: number | null;
  blocks: Blocks[];
  encouraged?: boolean;
}

export type ComplianceStatus = "complete" | "dueSoon" | "overdue" | "upcoming";

export interface ComplianceItem {
  id: string;
  group: ComplianceGroup;
  /** Player id for players and parents (the guardian of that player), staff id for staff */
  subjectId: string;
  subjectName: string;
  team?: TeamKey;
  requirementId: string;
  status: ComplianceStatus;
  due: string;
  reminded: boolean;
}

export type TripRole = "starter" | "sub" | "reserve" | "notTraveling";

export interface TripEntry {
  playerId: string;
  role: TripRole;
  room: string;
  schoolExcused: boolean;
}

export interface Trip {
  id: string;
  team: TeamKey;
  opponent: string;
  venue: string;
  date: string;
  departTime: string;
  spots: number;
  schoolDaysMissed: number;
  classesMissed: number;
  workRequestsReceived: number;
  workRequestsPending: number;
  roster: TripEntry[];
  finalized: boolean;
}

export interface Session {
  id: string;
  team: TeamKey;
  date: string;
  time: string;
  type: "training" | "match" | "gym" | "studyHall" | "recovery" | "travel";
  title: string;
  location: string;
  durationMin: number;
  /** Session plan */
  theme?: string;
  principleId?: string;
  drills?: string[];
  matchId?: string;
  /** For past sessions: players with a logged observation, out of expected */
  logged?: number;
  expected?: number;
}

export type Formation = "4-3-3" | "4-2-3-1" | "3-5-2" | "4-4-2";
export const FORMATIONS: Formation[] = ["4-3-3", "4-2-3-1", "3-5-2", "4-4-2"];

export interface DepthChart {
  formation: Formation;
  /** Ordered player ids per position: 1st choice, 2nd, 3rd... */
  byPosition: Record<Position, string[]>;
  /** Starting XI player ids from the last match, for "Compare last XI" */
  lastXI: string[];
  publishedAt?: string;
}

export interface AcademicRecord {
  playerId: string;
  gpaTrend: number[];
  attendancePct: number;
  missingAssignments: number;
  missingOnTravelDays: number;
  studyHallPct: number;
  status: "onTrack" | "needsSupport";
  ncaaCoreCompleted?: number;
  supportPlan?: string;
  supportPlanApproved: boolean;
}

export interface TimetableSlot {
  day: "Mon" | "Tue" | "Wed" | "Thu" | "Fri";
  time: string;
  label: string;
  kind: "class" | "training" | "studyHall" | "travel";
}

export interface PartnerClub {
  id: string;
  name: string;
  status: "synced" | "placeholder";
  players: number;
  lastSync: string;
}

export type PipelineStage = "Watching" | "ID session invited" | "Trial" | "Offer";
export const PIPELINE_STAGES: PipelineStage[] = ["Watching", "ID session invited", "Trial", "Offer"];

export interface ProspectNote {
  author: string;
  role: string;
  text: string;
  date: string;
}

export interface Prospect {
  id: string;
  name: string;
  clubId: string;
  ageGroup: "U11" | "U12";
  position: Position;
  birthQuarter: 1 | 2 | 3 | 4;
  stage: PipelineStage;
  lastSeenBy: string;
  lastSeen: string;
  notes: ProspectNote[];
}

export interface Reinforcement {
  id: string;
  name: string;
  clubId: string;
  ageGroup: string;
  position: Position;
  gapTeam: TeamKey;
  gapReason: string;
  note: string;
  trialRequested: boolean;
}

export type ReminderType =
  | "sessionLog"
  | "notLogged7d"
  | "wellnessDrop"
  | "planReview"
  | "parentReport"
  | "complianceDue"
  | "turning18"
  | "growthAlert";

export const REMINDER_LABEL: Record<ReminderType, string> = {
  sessionLog: "After-session logging prompts",
  notLogged7d: "Players not logged in 7 days",
  wellnessDrop: "Wellness drops",
  planReview: "Plan reviews due",
  parentReport: "Parent report deadlines",
  complianceDue: "Compliance due dates",
  turning18: "Players turning 18",
  growthAlert: "Growth and load alerts",
};

export interface Reminder {
  id: string;
  type: ReminderType;
  roles: RoleKey[];
  team?: TeamKey;
  playerId?: string;
  title: string;
  detail: string;
  due: string;
  href: string;
  done: boolean;
}

export interface ParentReport {
  playerId: string;
  /** ISO date inside the month the report covers */
  month: string;
  status: "sent" | "draft" | "due";
  due: string;
  summary: string;
  coachName: string;
}

export interface ImportedRow {
  name: string;
  birthDate: string;
  team: string;
  position: string;
  number: string;
  school: string;
  guardianEmail: string;
}

/* ---------------- Methodology ---------------- */

export type Moment = "inPossession" | "defTransition" | "outOfPossession" | "attTransition";
export const MOMENTS: Moment[] = ["inPossession", "defTransition", "outOfPossession", "attTransition"];
export const MOMENT_LABEL: Record<Moment, string> = {
  inPossession: "In possession",
  defTransition: "Defensive transition",
  outOfPossession: "Out of possession",
  attTransition: "Attacking transition",
};

export interface Principle {
  id: string;
  moment: Moment;
  /** Short name used on chips, for example "Defending in transition" */
  name: string;
  /** One-line game model statement */
  statement: string;
  description: string;
  subPrinciples: string[];
  coachingPoints: string[];
  drills: string[];
}

export type CurriculumLevel = "Introduce" | "Develop" | "Master";
export const CURRICULUM_LEVELS: CurriculumLevel[] = ["Introduce", "Develop", "Master"];
/** principleId -> team -> level. Missing means blank. */
export type Curriculum = Record<string, Partial<Record<TeamKey, CurriculumLevel>>>;

/* ---------------- Attendance ---------------- */

export type AttendanceMark = "late" | "excused" | "unexcused";
/** sessionId -> playerId -> mark. Only exceptions are stored: no entry means Present. */
export type Attendance = Record<string, Record<string, AttendanceMark>>;

/* ---------------- Matches ---------------- */

export interface MatchAppearance {
  playerId: string;
  started: boolean;
  minutes: number;
  goals: number;
  assists: number;
  /** Coach rating 1 to 5 */
  rating: number;
  note?: string;
}

export interface Match {
  id: string;
  team: TeamKey;
  date: string;
  opponent: string;
  home: boolean;
  scoreFor: number;
  scoreAgainst: number;
  competition: string;
  clipIds: string[];
  appearances: MatchAppearance[];
}

/* ---------------- Progression ---------------- */

export interface PromotionCandidate {
  id: string;
  playerId: string;
  toStage: string;
  recommendedBy: string;
  reviewDate: string;
  note: string;
}

export interface CollegePathway {
  playerId: string;
  targetSchools: { name: string; interest: "High" | "Medium" | "Early" }[];
  contactsLogged: number;
}

/* ---------------- Welfare ---------------- */

export interface WelfareCheckin {
  id: string;
  playerId: string;
  date: string;
  /** General wellbeing 1 to 5 */
  score: number;
  /** Neutral, general note. Never a diagnosis or sensitive detail. */
  note: string;
  followUp?: string;
  authorId: string;
  authorName: string;
}

export interface Dataset {
  generatedFor: string;
  /** The fictional player used for the Parent and Player personas */
  demoPlayerId: string;
  /** True when the roster came from /settings/import */
  importedRoster: boolean;
  staff: Staff[];
  players: Player[];
  injuries: Injury[];
  alerts: PreventionAlert[];
  observations: Observation[];
  focusAreas: FocusArea[];
  clips: Clip[];
  trainingItems: TrainingItem[];
  /** Player ids whose weekly training list the Head Coach has approved */
  approvedWeeklyLists: string[];
  requirements: Requirement[];
  complianceItems: ComplianceItem[];
  trips: Trip[];
  sessions: Session[];
  depth: Record<TeamKey, DepthChart>;
  academics: AcademicRecord[];
  timetable: TimetableSlot[];
  partnerClubs: PartnerClub[];
  prospects: Prospect[];
  reinforcements: Reinforcement[];
  reminders: Reminder[];
  reports: ParentReport[];
  principles: Principle[];
  curriculum: Curriculum;
  attendance: Attendance;
  matches: Match[];
  promotions: PromotionCandidate[];
  collegePathways: CollegePathway[];
  welfareCheckins: WelfareCheckin[];
}
