"use client";

import { Activity, GraduationCap, MessageSquareText, ShieldCheck, TrendingUp, Users } from "lucide-react";
import { CORNERS, TEAMS, type Corner } from "@/data/types";
import { daysFromToday, relDay } from "@/lib/dates";
import { complianceRate } from "@/lib/selectors";
import { useApp } from "@/lib/store";
import { pct } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Kpi, ProgressBar } from "@/components/common";
import { CardContent, MoreLink, Panel } from "./shared";

const TARGET: Record<Corner, number> = { technical: 35, tactical: 30, physical: 20, psychological: 15 };

export function DirectorDashboard() {
  const { db, visiblePlayers, team } = useApp();
  const ids = new Set(visiblePlayers.map((p) => p.id));
  const obs = db.observations.filter((o) => ids.has(o.playerId));
  const obsWeek = obs.filter((o) => daysFromToday(o.date) >= -7);
  const obsMonth = obs.filter((o) => daysFromToday(o.date) >= -30);
  const plansCurrent = visiblePlayers.filter((p) => p.planUpdatedDaysAgo < 30).length;
  const growth = visiblePlayers.filter((p) => p.growthPhase).length;
  const compItems = db.complianceItems.filter((c) => (c.group === "staff" ? team === "All" || c.team === team : ids.has(c.subjectId)));
  const needSupport = db.academics.filter((a) => ids.has(a.playerId) && a.status === "needsSupport").length;
  const teams = TEAMS.filter((t) => team === "All" || t === team);

  const rows = teams.map((t) => {
    const squad = db.players.filter((p) => p.team === t);
    const sIds = new Set(squad.map((p) => p.id));
    const reports = db.reports.filter((r) => sIds.has(r.playerId));
    return {
      team: t,
      players: squad.length,
      notes: db.observations.filter((o) => sIds.has(o.playerId) && daysFromToday(o.date) >= -7).length,
      plans: pct(squad.filter((p) => p.planUpdatedDaysAgo < 30).length, squad.length),
      sent: reports.filter((r) => r.status === "sent").length,
      reports: reports.length,
      injuries: db.injuries.filter((i) => i.active && sIds.has(i.playerId)).length,
      growth: squad.filter((p) => p.growthPhase).length,
      alerts: db.alerts.filter((a) => a.status === "open" && sIds.has(a.playerId)).length,
    };
  });

  const coaches = db.staff.filter(
    (s) => !s.sample && (s.group === "Coaching" || s.group === "Goalkeeping") && (team === "All" || !s.team || s.team === team),
  );
  const coachRows = coaches.map((s) => {
    const mine = db.observations.filter((o) => o.authorId === s.id);
    const recent = mine.filter((o) => daysFromToday(o.date) >= -14);
    const group = s.team ? db.players.filter((p) => p.team === s.team) : db.players.filter((p) => p.position === "GK");
    const covered = new Set(recent.map((o) => o.playerId)).size;
    return { s, notes: recent.length, covered, group: group.length, last: mine[0]?.date };
  });

  return (
    <div className="space-y-5">
      <div data-tour="dashboard-kpis" className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
        <Kpi label="Active players" value={visiblePlayers.length} hint={team === "All" ? "Across 5 age groups" : `${team} squad`} icon={<Users />} />
        <Kpi label="Coach notes this week" value={obsWeek.length} hint="Voice, video and session notes" tone="teal" icon={<MessageSquareText />} />
        <Kpi label="Plans up to date" value={`${pct(plansCurrent, visiblePlayers.length)}%`} hint={`${plansCurrent} of ${visiblePlayers.length} reviewed in 30 days`} icon={<TrendingUp />} />
        <Kpi label="Growth-phase flags" value={growth} hint="Load reduced, staff approved" tone="warning" icon={<Activity />} />
        <Kpi label="Compliance rate" value={`${complianceRate(compItems)}%`} hint="Players, parents and staff" tone="success" icon={<ShieldCheck />} />
        <Kpi label="Need academic support" value={needSupport} hint="Support plans with Education" tone="accent" icon={<GraduationCap />} />
      </div>

      <Panel title="By team" action={<MoreLink href="/players">All players</MoreLink>}>
        <div className="overflow-x-auto">
          <table className="tbl">
            <thead>
              <tr>
                <th>Team</th>
                <th>Players</th>
                <th>Notes per week</th>
                <th>Plans current</th>
                <th>Parent reports</th>
                <th>Injuries</th>
                <th>Flags</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.team}>
                  <td className="font-display font-semibold">{r.team}</td>
                  <td>{r.players}</td>
                  <td>{r.notes}</td>
                  <td>
                    <div className="flex items-center gap-2">
                      <ProgressBar value={r.plans} label={`${r.team} plans current`} className="w-20" />
                      <span>{r.plans}%</span>
                    </div>
                  </td>
                  <td>
                    <Badge tone={r.sent === r.reports ? "success" : "info"}>
                      {r.sent} of {r.reports} sent
                    </Badge>
                  </td>
                  <td>{r.injuries ? <Badge tone="danger">{r.injuries} injured</Badge> : <span className="text-muted">None</span>}</td>
                  <td>
                    <div className="flex flex-wrap gap-1">
                      {r.growth ? <Badge tone="warning">{r.growth} growth phase</Badge> : null}
                      {r.alerts ? <Badge tone="accent">{r.alerts} open alerts</Badge> : null}
                      {!r.growth && !r.alerts ? <span className="text-muted">None</span> : null}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Panel>

      <div className="grid gap-5 lg:grid-cols-5">
        <Panel title="Curriculum coverage" className="lg:col-span-2">
          <CardContent className="space-y-4">
            <p className="text-xs text-muted">Share of observations in the last 30 days by corner, against the methodology target.</p>
            {CORNERS.map((c) => {
              const share = pct(obsMonth.filter((o) => o.corner === c).length, obsMonth.length);
              const diff = share - TARGET[c];
              return (
                <div key={c}>
                  <div className="mb-1 flex items-center justify-between text-sm">
                    <span className="font-medium capitalize text-ink">{c}</span>
                    <span className="text-muted">
                      {share}% · target {TARGET[c]}% ({diff >= 0 ? "+" : ""}
                      {diff})
                    </span>
                  </div>
                  <div className="relative">
                    <ProgressBar value={share} tone={Math.abs(diff) <= 5 ? "teal" : "accent"} label={`${c} coverage ${share} percent, target ${TARGET[c]} percent`} />
                    <span aria-hidden="true" className="absolute -top-0.5 h-3 w-0.5 bg-ink" style={{ left: `${TARGET[c]}%` }} />
                  </div>
                </div>
              );
            })}
            <p className="text-xs text-muted">The white marker shows the target for each corner.</p>
          </CardContent>
        </Panel>

        <Panel title="Staff logging coverage" className="lg:col-span-3" action={<span className="text-xs text-muted">Last 14 days</span>}>
          <div className="overflow-x-auto">
            <table className="tbl">
              <thead>
                <tr>
                  <th>Coach</th>
                  <th>Group</th>
                  <th>Notes</th>
                  <th>Players covered</th>
                  <th>Last note</th>
                </tr>
              </thead>
              <tbody>
                {coachRows.map(({ s, notes, covered, group, last }) => (
                  <tr key={s.id}>
                    <td>
                      <span className="block font-medium text-ink">{s.name}</span>
                      <span className="block text-xs text-muted">{s.title}</span>
                    </td>
                    <td>{s.team ?? "Goalkeepers"}</td>
                    <td>{notes}</td>
                    <td>
                      <div className="flex items-center gap-2">
                        <ProgressBar value={pct(covered, group)} label={`${s.name} players covered`} className="w-20" />
                        <span className="whitespace-nowrap">
                          {covered} of {group}
                        </span>
                      </div>
                    </td>
                    <td className="whitespace-nowrap text-muted">{last ? relDay(last) : "Not yet"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Panel>
      </div>
    </div>
  );
}
