import type { Staff } from "./types";

/**
 * Real academy staff names and titles (source: atlutd.com/academy/staff).
 * Rule: real staff only ever appear as authors of neutral or positive coaching
 * notes and as owners of tasks, and always show as fully compliant.
 * Anything overdue or negative belongs to records marked `sample: true`.
 */
export const STAFF: Staff[] = [
  // Administration and operations
  { id: "s-perez", name: "Javier Perez", title: "Academy Director · Methodology", group: "Administration", role: "director" },
  { id: "s-fouch", name: "Christina Fouch", title: "Academy Administrative Manager", group: "Administration", role: "admin" },
  { id: "s-dykes", name: "Carlee Dykes", title: "Academy Administrator", group: "Administration", role: "admin" },
  { id: "s-lathan", name: "Stewart Lathan", title: "Player Welfare and Education Officer", group: "Administration", role: "education" },
  { id: "s-benavides", name: "Henry Benavides", title: "Operations Coordinator", group: "Administration", role: "admin" },
  // Coaching
  { id: "s-turek", name: "Steven Turek", title: "U18 Head Coach", group: "Coaching", role: "headCoach", team: "U18" },
  { id: "s-collins", name: "Luke Collins", title: "U18 Assistant Coach", group: "Coaching", role: "assistantCoach", team: "U18" },
  { id: "s-childress", name: "Colby Childress", title: "U16 Head Coach", group: "Coaching", role: "headCoach", team: "U16" },
  { id: "s-bell", name: "Jordan Bell", title: "U16 Assistant Coach", group: "Coaching", role: "assistantCoach", team: "U16" },
  { id: "s-covino", name: "Steven Covino", title: "U15 Head Coach", group: "Coaching", role: "headCoach", team: "U15" },
  { id: "s-mcilroy", name: "Joel McIlroy", title: "U15 Assistant Coach", group: "Coaching", role: "assistantCoach", team: "U15" },
  { id: "s-ramos", name: "Bruno Ramos", title: "U14 Head Coach", group: "Coaching", role: "headCoach", team: "U14" },
  { id: "s-junior", name: "Carlyle Junior", title: "U14 Assistant Coach", group: "Coaching", role: "assistantCoach", team: "U14" },
  { id: "s-herlinger", name: "Colin Herlinger", title: "U13 Head Coach", group: "Coaching", role: "headCoach", team: "U13" },
  { id: "s-schmidt", name: "Skyler Schmidt", title: "U13 Assistant Coach", group: "Coaching", role: "assistantCoach", team: "U13" },
  // Goalkeeping
  { id: "s-schultze", name: "Zack Schultze", title: "Goalkeeper Coach", group: "Goalkeeping", role: "gkCoach" },
  { id: "s-billington", name: "Bryce Billington", title: "Assistant Goalkeeper Coach", group: "Goalkeeping", role: "gkCoach" },
  // Performance
  { id: "s-marinelli", name: "Tomaz Marinelli", title: "Head of Performance", group: "Performance", role: "performance" },
  { id: "s-miller", name: "Ashton Miller", title: "Performance Coach", group: "Performance", role: "performance" },
  { id: "s-torres", name: "Fernando Torres", title: "Performance Coach", group: "Performance", role: "performance" },
  // Medical
  { id: "s-willimon", name: "Dr. Cliff Willimon", title: "Academy Doctor", group: "Medical", role: "medical" },
  { id: "s-franklin", name: "Macy Franklin", title: "Senior Athletic Trainer", group: "Medical", role: "medical" },
  { id: "s-kloehs", name: "Dave Kloehs", title: "Athletic Trainer", group: "Medical", role: "medical" },
  { id: "s-karweick", name: "Bri Karweick", title: "Athletic Trainer", group: "Medical", role: "medical" },
  { id: "s-bryant", name: "Cassie Bryant", title: "Athletic Trainer", group: "Medical", role: "medical" },
  { id: "s-rodriguez", name: "Zach Rodriguez", title: "Athletic Trainer", group: "Medical", role: "medical" },
  // Scouting
  { id: "s-lynch", name: "Michael Lynch", title: "Head Academy Development Scout", group: "Scouting", role: "scout" },
  { id: "s-clayton", name: "Will Clayton", title: "Academy Scout", group: "Scouting", role: "scout" },
  { id: "s-gookins", name: "Kyle Gookins", title: "Academy Scout", group: "Scouting", role: "scout" },
  // Support
  { id: "s-lopez", name: "Brayn Lopez", title: "Equipment Manager", group: "Support", role: "admin" },
  { id: "s-lazaro", name: "Cristina Lazaro", title: "Psychologist", group: "Support", role: "psychologist" },
  // Fictional records
  { id: "s-sample-idp", name: "Dario Whitlock", title: "IDP Coach", group: "Coaching", role: "idp", sample: true },
  { id: "s-sample-coach", name: "Renata Okafor", title: "Volunteer Assistant Coach", group: "Coaching", role: "assistantCoach", team: "U13", sample: true },
  { id: "s-sample-manager", name: "Pete Vandersloot", title: "Team Manager", group: "Administration", role: "admin", sample: true },
  { id: "s-sample-trainer", name: "Imani Castellan", title: "Per Diem Athletic Trainer", group: "Medical", role: "medical", sample: true },
];

export const STAFF_BY_ID: Record<string, Staff> = Object.fromEntries(STAFF.map((s) => [s.id, s]));

export function staffName(id: string) {
  return STAFF_BY_ID[id]?.name ?? "Staff";
}
