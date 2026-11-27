"use client";

import { Activity, ArrowRight, GraduationCap, TrendingUp, Users } from "lucide-react";
import Link from "next/link";
import { MOMENT_LABEL, MOMENTS, TEAMS } from "@/data/types";
import { daysFromToday } from "@/lib/dates";
import { complianceRate } from "@/lib/selectors";
import { useApp } from "@/lib/store";
import { cn, pct } from "@/lib/utils";
import { ProgressBar } from "@/components/common";
import { CardContent, MoreLink, Panel } from "./shared";

/** Targets used to decide what counts as off target on this page. */
const PLAN_TARGET = 80;
/** A team's injuries or open alerts are flagged when they are this far above the academy average. */
const ABOVE_AVERAGE = 1.25;

type KpiKey = "players" | "plans" | "growth" | "academics";

function DashKpi({ label, value, hint, icon, headline }: { label: string; value: React.ReactNode; hint: string; icon: React.ReactNode; headline?: boolean }) {
  return (
    <div className={cn("rounded-xl border bg-surface p-4", headline ? "border-warning/60 bg-warning-soft/40" : "border-line")}>
      <div className="flex items-center justify-between gap-2">
        <span className="text-[11px] font-semibold uppercase tracking-wider text-muted">{label}</span>
        <span className="text-muted [&_svg]:size-4">{icon}</span>
      </div>
      <div className={cn("mt-1.5 font-display font-semibold text-ink", headline ? "text-4xl sm:text-5xl" : "text-3xl")}>{value}</div>
      <div className="mt-0.5 text-xs text-muted">{hint}</div>
      {headline ? <div className="mt-2 text-xs font-medium text-warning">Needs attention first</div> : null}
    </div>
  );
}

export function DirectorDashboard() {
  const { db, visiblePlayers, team } = useApp();
  const ids = new Set(visiblePlayers.map((p) => p.id));
  const obs = db.observations.filter((o) => ids.has(o.playerId));
  const obsWeek = obs.filter((o) => daysFromToday(o.date) >= -7);
  const obsMonth = obs.filter((o) => daysFromToday(o.date) >= -30);
  const plansCurrent = visiblePlayers.filter((p) => p.planUpdatedDaysAgo < 30).length;
  const plansPct = pct(plansCurrent, visiblePlayers.length);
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

  // Academy-wide averages, so the comparison still means something when one team is selected.
  const perTeam = TEAMS.map((t) => {
    const sIds = new Set(db.players.filter((p) => p.team === t).map((p) => p.id));
    return {
      injuries: db.injuries.filter((i) => i.active && sIds.has(i.playerId)).length,
      alerts: db.alerts.filter((a) => a.status === "open" && sIds.has(a.playerId)).length,
    };
  });
  const avg = (key: "injuries" | "alerts") => perTeam.reduce((a, r) => a + r[key], 0) / Math.max(1, perTeam.length);
  const high = (value: number, key: "injuries" | "alerts") => value > 0 && value > avg(key) * ABOVE_AVERAGE;

  /* ---------- Needs you today: at most three items, most pressing first ---------- */
  const openAlerts = db.alerts.filter((a) => a.status === "open" && ids.has(a.playerId));
  const highAlerts = openAlerts.filter((a) => a.severity === "high").length;
  const behind = rows.filter((r) => r.plans < PLAN_TARGET);
  const trip = db.trips.find((t) => team === "All" || t.team === team);
  const noConsent = trip
    ? trip.roster.filter(
        (e) => (e.role === "starter" || e.role === "sub") && db.complianceItems.some((c) => c.subjectId === e.playerId && c.requirementId === "pa-travel" && c.status === "overdue"),
      ).length
    : 0;
  const needs: { text: string; href: string; cta: string }[] = [];
  if (behind.length)
    needs.push({
      text: `${behind.map((r) => `${r.team} (${r.plans}%)`).join(", ")} ${behind.length === 1 ? "is" : "are"} below the ${PLAN_TARGET}% target for development plans up to date.`,
      href: "/players",
      cta: "Open Players",
    });
  if (openAlerts.length)
    needs.push({
      text: `${openAlerts.length} open growth and load ${openAlerts.length === 1 ? "alert is" : "alerts are"} waiting for staff review${highAlerts ? `, ${highAlerts} marked high` : ""}.`,
      href: "/health",
      cta: "Open Health and load",
    });
  if (trip && noConsent)
    needs.push({
      text: `${noConsent} traveling ${noConsent === 1 ? "player is" : "players are"} missing consent for the ${trip.team} trip to ${trip.venue}.`,
      href: "/travel",
      cta: "Open Travel",
    });
  if (needSupport)
    needs.push({
      text: `${needSupport} ${needSupport === 1 ? "player is" : "players are"} flagged for academic support.`,
      href: "/academics",
      cta: "Open Academics",
    });
  const today = needs.slice(0, 3);

  // The headline card is the metric furthest from where it should be.
  const headline: KpiKey = plansPct < 90 ? "plans" : needSupport > 0 ? "academics" : growth > 0 ? "growth" : "players";
  const cards: Record<KpiKey, React.ReactNode> = {
    players: <DashKpi key="players" label="Active players" value={visiblePlayers.length} hint={team === "All" ? "Across 5 age groups" : `${team} squad`} icon={<Users />} headline={headline === "players"} />,
    plans: (
      <DashKpi
        key="plans"
        label="Plans up to date"
        value={`${plansPct}%`}
        hint={`${plansCurrent} of ${visiblePlayers.length} reviewed in 30 days. Target 90%.`}
        icon={<TrendingUp />}
        headline={headline === "plans"}
      />
    ),
    growth: <DashKpi key="growth" label="Growth-phase flags" value={growth} hint="Load reduced, staff approved" icon={<Activity />} headline={headline === "growth"} />,
    academics: <DashKpi key="academics" label="Need academic support" value={needSupport} hint="Support plans with Education" icon={<GraduationCap />} headline={headline === "academics"} />,
  };
  const order: KpiKey[] = [headline, ...(["players", "plans", "growth", "academics"] as KpiKey[]).filter((k) => k !== headline)];

  const quiet = "font-medium text-ink underline decoration-line underline-offset-2 hover:decoration-ink";

  return (
    <div className="space-y-5">
      <p className="-mt-3 text-sm text-muted">
        <span className="font-medium text-ink">{obsWeek.length}</span> coach notes this week
        <span aria-hidden="true"> · </span>
        <span className="font-medium text-ink">{complianceRate(compItems)}%</span>{" "}
        <Link href="/compliance" className={quiet}>
          compliance rate
        </Link>
        <span aria-hidden="true"> · </span>
        <Link href="/staff-board#staff-logging" className={quiet}>
          View staff logging
        </Link>
      </p>

      <section aria-labelledby="needs-h" className="rounded-xl border border-line bg-surface">
        <h2 id="needs-h" className="border-b border-line px-4 py-2.5 font-display text-sm font-semibold text-ink">
          Needs you today
        </h2>
        {today.length ? (
          <ul className="divide-y divide-line">
            {today.map((n) => (
              <li key={n.href} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 px-4 py-2.5">
                <span className="min-w-0 flex-1 basis-64 text-sm text-ink">{n.text}</span>
                <Link href={n.href} className="inline-flex shrink-0 items-center gap-1 text-sm font-medium text-muted hover:text-ink">
                  {n.cta} <ArrowRight className="size-3.5" aria-hidden="true" />
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <p className="px-4 py-3 text-sm text-muted">Nothing needs you right now.</p>
        )}
      </section>

      <div data-tour="dashboard-kpis" className="grid grid-cols-2 gap-3 lg:grid-cols-[1.35fr_1fr_1fr_1fr]">
        {order.map((k) => cards[k])}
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
                <th>Growth phase</th>
                <th>Open alerts</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => {
                const plansOff = r.plans < PLAN_TARGET;
                const flag = "font-semibold text-danger";
                return (
                  <tr key={r.team}>
                    <td className="font-display font-semibold">{r.team}</td>
                    <td>{r.players}</td>
                    <td>{r.notes}</td>
                    <td>
                      <div className="flex items-center gap-2">
                        <ProgressBar value={r.plans} tone={plansOff ? "danger" : "teal"} label={`${r.team} plans current`} className="w-20" />
                        <span className={cn("whitespace-nowrap", plansOff && flag)}>
                          {r.plans}%{plansOff ? ` · below ${PLAN_TARGET}%` : ""}
                        </span>
                      </div>
                    </td>
                    <td className="whitespace-nowrap">
                      {r.sent} of {r.reports} sent
                    </td>
                    <td className={cn("whitespace-nowrap", high(r.injuries, "injuries") && flag)}>
                      {r.injuries}
                      {high(r.injuries, "injuries") ? " · above average" : ""}
                    </td>
                    <td>{r.growth}</td>
                    <td className={cn("whitespace-nowrap", high(r.alerts, "alerts") && flag)}>
                      {r.alerts}
                      {high(r.alerts, "alerts") ? " · above average" : ""}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Panel>

      <Panel title="Methodology coverage" action={<MoreLink href="/methodology">Methodology</MoreLink>}>
        <CardContent className="space-y-4">
          <p className="text-xs text-muted">
            Share of principle-linked observations in the last 30 days, by moment of the game. {linked.length} of {obsMonth.length} notes link to a principle.
          </p>
          {linked.length === 0 ? (
            <p className="py-4 text-center text-sm text-muted">No observations link to a principle yet. Record a voice note to start.</p>
          ) : (
            <div className="grid gap-x-8 gap-y-4 md:grid-cols-2">
              {momentRows.map((m) => (
                <div key={m.moment}>
                  <div className="mb-1 flex items-center justify-between gap-2 text-sm">
                    <span className="font-medium text-ink">{MOMENT_LABEL[m.moment]}</span>
                    <span className={m.share < 10 ? "font-semibold text-danger" : "text-muted"}>
                      {m.share}% · {m.count} notes{m.share < 10 ? " · low" : ""}
                    </span>
                  </div>
                  <ProgressBar value={m.share} tone={m.share < 10 ? "danger" : "teal"} label={`${MOMENT_LABEL[m.moment]} coverage ${m.share} percent`} />
                </div>
              ))}
            </div>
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
    </div>
  );
}
