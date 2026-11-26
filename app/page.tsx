"use client";

import { fmtDate } from "@/lib/dates";
import { ROLE_BY_KEY } from "@/lib/permissions";
import { useApp } from "@/lib/store";
import { PageHeader } from "@/components/common";
import { DirectorDashboard } from "@/components/dashboard/DirectorDashboard";
import {
  AdminDashboard, CoachDashboard, EducationDashboard, HealthDashboard, ParentDashboard, PlayerDashboard, PsychologistDashboard, ScoutDashboard,
} from "@/components/dashboard/RoleDashboards";
import { TourButton } from "@/components/dashboard/shared";

export default function DashboardPage() {
  const { role, persona, db, team } = useApp();
  const view = {
    director: <DirectorDashboard />,
    headCoach: <CoachDashboard />,
    assistantCoach: <CoachDashboard />,
    gkCoach: <CoachDashboard />,
    idp: <CoachDashboard />,
    performance: <HealthDashboard />,
    medical: <HealthDashboard />,
    education: <EducationDashboard />,
    psychologist: <PsychologistDashboard />,
    admin: <AdminDashboard />,
    scout: <ScoutDashboard />,
    parent: <ParentDashboard />,
    player: <PlayerDashboard />,
  }[role];
  const scope = role === "parent" || role === "player" || role === "scout" || role === "admin" ? "" : team === "All" ? " · All teams" : ` · ${team}`;
  return (
    <>
      <PageHeader
        title={`Welcome, ${persona.name.replace(/^Dr\. /, "").split(" ")[0]}`}
        subtitle={`${ROLE_BY_KEY[role].label} view${scope} · ${fmtDate(db.generatedFor, { weekday: "long", month: "long", day: "numeric" })}`}
        actions={<TourButton />}
      />
      {view}
    </>
  );
}
