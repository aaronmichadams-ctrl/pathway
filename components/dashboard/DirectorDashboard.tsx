"use client";

import { Activity, GraduationCap, MessageSquareText, ShieldCheck, TrendingUp, Users } from "lucide-react";
import Link from "next/link";
import { MOMENT_LABEL, MOMENTS, TEAMS } from "@/data/types";
import { daysFromToday, relDay } from "@/lib/dates";
import { complianceRate } from "@/lib/selectors";
import { useApp } from "@/lib/store";
import { pct } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Kpi, ProgressBar } from "@/components/common";
import { CardContent, MoreLink, Panel } from "./shared";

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
  const linked = obsMonth.filter((o) => o.principleId && db.principles.some((p) => p.id === o.principleId));
  const perPrinciple = db.principles
    .map((p) => ({ p, count: linked.filter((o) => o.principleId === p.id).length }))
    .sort((a, b) => b.count - a.count);
  const momentRows = MOMENTS.map((moment) => {
    const count = perPrinciple.filter((x) => x.p.moment === moment).reduce((a, x) => a + x.count, 0);
    return { moment, count, share: pct(count, linked.length) };
  });
  const most = perPrinciple[0];
  const least = perPrinciple.length > 1 ? perPrinciple[perPrinciple.length - 1] : undefined;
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
        <Kpi label="Growth-phase flags" value={growth} hint="Load reduced, staff approved" tone="info" icon={<Activity />} />
        <Kpi label="Compliance rate" value={`${complianceRate(compItems)}%`} hint="Players, parents and staff" tone="success" icon={<ShieldCheck />} />
        <Kpi label="Need academic support" value={needSupport} hint="Support plans with Education" tone="info" icon={<GraduationCap />} />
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
                      {r.growth ? <Badge tone="info">{r.growth} growth phase</Badge> : null}
                      {r.alerts ? <Badge tone="neutral">{r.alerts} open alerts</Badge> : null}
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
        <Panel title="Methodology coverage" className="lg:col-span-2" action={<MoreLink href="/methodology">Methodology</MoreLink>}>
          <CardContent className="space-y-4">
            <p className="text-xs text-muted">
              Share of principle-linked observations in the last 30 days, by moment of the game. {linked.length} of {obsMonth.length} notes link to a principle.
            </p>
            {linked.length === 0 ? (
              <p className="py-4 text-center text-sm text-muted">No observations link to a principle yet. Record a voice note to start.</p>
            ) : (
              momentRows.map((m) => (
                <div key={m.moment}>
                  <div className="mb-1 flex items-center justify-between gap-2 text-sm">
                    <span className="font-medium text-ink">{MOMENT_LABEL[m.moment]}</span>
                    <span className="text-muted">
                      {m.share}% · {m.count} notes
                    </span>
                  </div>
                  <ProgressBar value={m.share} tone={m.share < 10 ? "accent" : "teal"} label={`${MOMENT_LABEL[m.moment]} coverage ${m.share} percent`} />
                </div>
              ))
            )}
            {most ? (
              <div className="grid gap-2 border-t border-line pt-3 text-sm sm:grid-cols-2">
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-muted">Most coached</p>
                  <Link href={`/methodology?principle=${most.p.id}`} className="font-medium text-ink hover:underline">
                    {most.p.name}
                  </Link>
                  <p className="text-xs text-muted">{most.count} notes</p>
                </div>
                {least ? (
                  <div>
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-muted">Least coached</p>
                    <Link href={`/methodology?principle=${least.p.id}`} className="font-medium text-ink hover:underline">
                      {least.p.name}
                    </Link>
                    <p className="text-xs text-muted">{least.count === 0 ? "No notes in 30 days" : `${least.count} notes`}</p>
                  </div>
                ) : null}
              </div>
            ) : null}
          </CardContent>
        </Panel>

        <Panel title="Staff logging coverage" className="lg:col-span-3" action={<Badge tone="neutral">Sample data · last 14 days</Badge>}>
          <p className="border-b border-line px-4 py-2.5 text-xs text-muted">
            Sample data. The players are fictional and every number in this table is invented for the demo. It says nothing about any real coach&apos;s work.
          </p>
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
