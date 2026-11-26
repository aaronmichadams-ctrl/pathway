"use client";

import Link from "next/link";
import { Activity, Mic, Play } from "lucide-react";
import { ALERT_REASON_LABEL, PIPELINE_STAGES, type Session } from "@/data/types";
import { daysFromToday, fmtDate, fmtDateLong, fmtMonth, relDay } from "@/lib/dates";
import { blockersFor, complianceRate, playerById, STATUS_LABEL } from "@/lib/selectors";
import { useApp } from "@/lib/store";
import { pct } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { CornerTag, Empty, Kpi, Notice, PlayerCell, PositionChip, ProgressBar, StatusPill } from "@/components/common";
import { CardContent, MoreLink, Panel, PlayerStatusList, SessionList } from "./shared";

function useUpcoming(limit: number, types?: Session["type"][]) {
  const { db, team } = useApp();
  return db.sessions
    .filter((s) => (team === "All" || s.team === team) && daysFromToday(s.date) >= 0 && (!types || types.includes(s.type)))
    .sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0))
    .slice(0, limit);
}

export function CoachDashboard() {
  const { db, visiblePlayers, team, role } = useApp();
  const sessions = useUpcoming(6);
  const queue = [...visiblePlayers].filter((p) => p.lastLoggedDaysAgo >= 4).sort((a, b) => b.lastLoggedDaysAgo - a.lastLoggedDaysAgo).slice(0, 8);
  const logged = visiblePlayers.filter((p) => p.lastLoggedDaysAgo <= 7).length;
  const openAlerts = db.alerts.filter((a) => a.status === "open");
  const flagged = visiblePlayers.filter((p) => p.status !== "available" || openAlerts.some((a) => a.playerId === p.id));
  const scope = role === "gkCoach" ? "goalkeepers" : role === "idp" ? "assigned players" : "players";

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Kpi label={`My ${scope}`} value={visiblePlayers.length} hint={team === "All" ? "All teams" : team} />
        <Kpi label="Logged this week" value={`${logged} of ${visiblePlayers.length}`} hint="At least one note in 7 days" tone="teal" />
        <Kpi label="To log" value={visiblePlayers.length - logged} hint="No notes in 7 days" tone="accent" />
        <Kpi label="Active flags" value={flagged.length} hint="Injury, load or wellness" tone="warning" />
      </div>
      <div className="grid gap-5 lg:grid-cols-2">
        <Panel
          title="To-log queue"
          action={
            <Button asChild size="sm">
              <Link href="/log">
                <Mic /> Record voice note
              </Link>
            </Button>
          }
        >
          {queue.length === 0 ? (
            <Empty>Every player has a recent note. Nothing to log.</Empty>
          ) : (
            <ul className="divide-y divide-line">
              {queue.map((p) => (
                <li key={p.id} className="flex items-center gap-3 px-4 py-2.5">
                  <div className="min-w-0 flex-1">
                    <PlayerCell player={p} href={`/players/${p.id}`} sub={`${p.team} · last note ${p.lastLoggedDaysAgo} days ago`} />
                  </div>
                  <PositionChip position={p.position} />
                  <Badge tone={p.lastLoggedDaysAgo > 7 ? "accent" : "neutral"}>{p.lastLoggedDaysAgo > 7 ? "Over 7 days" : "Due soon"}</Badge>
                </li>
              ))}
            </ul>
          )}
        </Panel>
        <Panel title="Upcoming sessions">
          <SessionList sessions={sessions} showTeam={team === "All"} />
        </Panel>
      </div>
      <Panel title="Players with active alerts" action={<MoreLink href="/health">Health and load</MoreLink>}>
        <PlayerStatusList
          players={flagged.slice(0, 10)}
          note={(p) => {
            const a = openAlerts.find((x) => x.playerId === p.id);
            return a ? `${p.team} · ${ALERT_REASON_LABEL[a.reason]} alert` : `${p.team} · ${STATUS_LABEL[p.status]}`;
          }}
        />
      </Panel>
    </div>
  );
}

export function HealthDashboard() {
  const { db, visiblePlayers } = useApp();
  const ids = new Set(visiblePlayers.map((p) => p.id));
  const count = (s: string) => visiblePlayers.filter((p) => p.status === s).length;
  const alerts = db.alerts.filter((a) => a.status === "open" && ids.has(a.playerId));
  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Kpi label="Available" value={count("available")} tone="success" hint="Full training" />
        <Kpi label="Injured" value={count("injured")} tone="danger" hint="In return to play" />
        <Kpi label="Modified or capped" value={count("modified") + count("capped")} tone="warning" hint="Load limits in place" />
        <Kpi label="Prevention alerts" value={alerts.length} tone="accent" hint="Waiting for staff review" />
      </div>
      <Panel title="Open prevention alerts" action={<MoreLink href="/health">Review in Health and load</MoreLink>}>
        <CardContent className="space-y-3">
          <Notice tone="teal">Suggestions only. Staff approve every change.</Notice>
          {alerts.length === 0 ? <Empty>No open alerts.</Empty> : null}
          <ul className="divide-y divide-line">
            {alerts.slice(0, 7).map((a) => {
              const p = playerById(db, a.playerId);
              if (!p) return null;
              return (
                <li key={a.id} className="flex flex-wrap items-start gap-3 py-2.5">
                  <div className="min-w-0 flex-1">
                    <PlayerCell player={p} href={`/players/${p.id}`} sub={`${p.team} · ${a.detail}`} />
                  </div>
                  <Badge tone="warning">{ALERT_REASON_LABEL[a.reason]}</Badge>
                  <span className="text-xs text-muted">{relDay(a.date)}</span>
                </li>
              );
            })}
          </ul>
        </CardContent>
      </Panel>
    </div>
  );
}

export function EducationDashboard() {
  const { db, visiblePlayers } = useApp();
  const ids = new Set(visiblePlayers.map((p) => p.id));
  const recs = db.academics.filter((a) => ids.has(a.playerId));
  const needs = recs.filter((a) => a.status === "needsSupport");
  const missing = recs.reduce((n, a) => n + a.missingAssignments, 0);
  const trip = db.trips[0];
  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Kpi label="On track" value={recs.length - needs.length} tone="success" hint={`of ${recs.length} players`} />
        <Kpi label="Need support" value={needs.length} tone="accent" hint="Support plan in place or pending" />
        <Kpi label="Missing assignments" value={missing} tone="warning" hint={`${recs.reduce((n, a) => n + a.missingOnTravelDays, 0)} linked to travel days`} />
        <Kpi label="Study hall attendance" value={`${Math.round(recs.reduce((n, a) => n + a.studyHallPct, 0) / Math.max(1, recs.length))}%`} hint="Average this term" />
      </div>
      {trip ? (
        <Notice tone="warning">
          {trip.team} travel to {trip.venue} {relDay(trip.date).toLowerCase()}: {trip.classesMissed} classes missed, {trip.workRequestsReceived} teacher work
          requests received and {trip.workRequestsPending} pending.
        </Notice>
      ) : null}
      <Panel title="Players needing support" action={<MoreLink href="/academics">Open Academics</MoreLink>}>
        {needs.length === 0 ? <Empty>All players are on track.</Empty> : null}
        <ul className="divide-y divide-line">
          {needs.slice(0, 8).map((a) => {
            const p = playerById(db, a.playerId);
            if (!p) return null;
            return (
              <li key={a.playerId} className="flex flex-wrap items-center gap-3 px-4 py-2.5">
                <div className="min-w-0 flex-1">
                  <PlayerCell player={p} sub={`${p.team} · ${p.school}, grade ${p.grade}`} />
                </div>
                <span className="text-xs text-muted">{a.missingAssignments} missing</span>
                <Badge tone={a.supportPlanApproved ? "success" : "info"}>{a.supportPlanApproved ? "Plan approved" : "Plan to approve"}</Badge>
              </li>
            );
          })}
        </ul>
      </Panel>
    </div>
  );
}

export function PsychologistDashboard() {
  const { db, visiblePlayers } = useApp();
  const ids = new Set(visiblePlayers.map((p) => p.id));
  const checkins = db.welfareCheckins.filter((w) => ids.has(w.playerId));
  const followUps = checkins.filter((w) => w.followUp && w.followUp >= db.generatedFor).sort((a, b) => (a.followUp! < b.followUp! ? -1 : 1));
  const thisWeek = followUps.filter((w) => daysFromToday(w.followUp!) <= 7);
  const recent = [...checkins].sort((a, b) => (a.date < b.date ? 1 : -1)).slice(0, 8);
  const last30 = checkins.filter((w) => daysFromToday(w.date) >= -30);
  const seen = new Set(last30.map((w) => w.playerId)).size;
  const avg = last30.length ? (last30.reduce((n, w) => n + w.score, 0) / last30.length).toFixed(1) : "0";
  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Kpi label="Follow-ups scheduled" value={followUps.length} tone="info" hint="Routine check-ins to come" />
        <Kpi label="Due this week" value={thisWeek.length} tone="accent" hint="In the next 7 days" />
        <Kpi label="Players seen" value={seen} tone="success" hint={`of ${visiblePlayers.length} in the last 30 days`} />
        <Kpi label="Average wellbeing" value={`${avg} of 5`} hint="Check-ins in the last 30 days" />
      </div>
      <Notice tone="info">
        Welfare notes are short and general. Coaches see only &quot;no action needed&quot; or &quot;follow-up scheduled&quot;, never the notes.
      </Notice>
      <div className="grid gap-5 lg:grid-cols-2">
        <Panel title="Follow-ups due" action={<MoreLink href="/players">All players</MoreLink>}>
          {followUps.length === 0 ? <Empty>No follow-ups scheduled. Add one from a player&apos;s Welfare tab.</Empty> : null}
          <ul className="divide-y divide-line">
            {followUps.slice(0, 8).map((w) => {
              const p = playerById(db, w.playerId);
              if (!p) return null;
              return (
                <li key={w.id} className="flex flex-wrap items-center gap-3 px-4 py-2.5">
                  <div className="min-w-0 flex-1">
                    <PlayerCell player={p} href={`/players/${p.id}?tab=welfare`} sub={`${p.team} · last check-in ${relDay(w.date).toLowerCase()}`} />
                  </div>
                  <Badge tone="info">
                    {fmtDate(w.followUp!)} · {relDay(w.followUp!)}
                  </Badge>
                </li>
              );
            })}
          </ul>
        </Panel>
        <Panel title="Recent check-ins">
          {recent.length === 0 ? <Empty>No check-ins logged yet. Start with the newest players in each group.</Empty> : null}
          <ul className="divide-y divide-line">
            {recent.map((w) => {
              const p = playerById(db, w.playerId);
              if (!p) return null;
              return (
                <li key={w.id} className="px-4 py-2.5">
                  <div className="flex flex-wrap items-center gap-3">
                    <div className="min-w-0 flex-1">
                      <PlayerCell player={p} href={`/players/${p.id}?tab=welfare`} sub={`${p.team} · ${fmtDate(w.date)} · ${w.authorName}`} />
                    </div>
                    <span className="text-xs font-medium text-ink">{w.score} of 5</span>
                  </div>
                  <p className="mt-1 pl-[38px] text-sm text-muted">{w.note}</p>
                </li>
              );
            })}
          </ul>
        </Panel>
      </div>
    </div>
  );
}

export function AdminDashboard() {
  const { db } = useApp();
  const groups = [
    { key: "players", label: "Players" },
    { key: "parents", label: "Parents" },
    { key: "staff", label: "Coaches and staff" },
  ] as const;
  const overdue = db.complianceItems.filter((c) => c.status === "overdue");
  const trip = db.trips[0];
  const blocked = trip
    ? trip.roster
        .filter((e) => e.role === "starter" || e.role === "sub")
        .map((e) => ({ p: playerById(db, e.playerId), b: blockersFor(db, e.playerId, "travel") }))
        .filter((x) => x.p && x.b.length)
    : [];
  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {groups.map((g) => {
          const items = db.complianceItems.filter((c) => c.group === g.key);
          return <Kpi key={g.key} label={g.label} value={`${complianceRate(items)}%`} hint={`${items.filter((i) => i.status === "overdue").length} overdue items`} tone="success" />;
        })}
        <Kpi label="Overdue items" value={overdue.length} tone="danger" hint="Players, parents and sample staff" />
      </div>
      <div className="grid gap-5 lg:grid-cols-2">
        <Panel title={trip ? `Trip blockers: ${trip.team} at ${trip.opponent}` : "Trip blockers"} action={<MoreLink href="/travel">Travel roster</MoreLink>}>
          {!trip ? <Empty>No trips scheduled.</Empty> : null}
          {trip && blocked.length === 0 ? <Empty>No blockers. The roster can be finalized.</Empty> : null}
          <ul className="divide-y divide-line">
            {blocked.map(({ p, b }) => (
              <li key={p!.id} className="flex flex-wrap items-center gap-3 px-4 py-2.5">
                <div className="min-w-0 flex-1">
                  <PlayerCell player={p!} sub={b.map((x) => x.name).join(", ")} />
                </div>
                <Badge tone="danger">Blocks travel</Badge>
              </li>
            ))}
          </ul>
          {trip ? <p className="border-t border-line px-4 py-2.5 text-xs text-muted">Departure {fmtDateLong(trip.date)} at {trip.departTime}. Finalize is blocked until these clear.</p> : null}
        </Panel>
        <Panel title="Overdue and due soon" action={<MoreLink href="/compliance">Compliance</MoreLink>}>
          <ul className="divide-y divide-line">
            {overdue.slice(0, 7).map((c) => (
              <li key={c.id} className="flex flex-wrap items-center gap-3 px-4 py-2.5">
                <div className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-medium text-ink">{db.requirements.find((r) => r.id === c.requirementId)?.name}</span>
                  <span className="block truncate text-xs text-muted">{c.subjectName}</span>
                </div>
                <Badge tone="danger">Overdue since {fmtDate(c.due)}</Badge>
              </li>
            ))}
          </ul>
        </Panel>
      </div>
    </div>
  );
}

export function ScoutDashboard() {
  const { db } = useApp();
  const recent = [...db.prospects].sort((a, b) => (a.lastSeen < b.lastSeen ? 1 : -1)).slice(0, 6);
  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {PIPELINE_STAGES.map((s, i) => (
          <Kpi key={s} label={s} value={db.prospects.filter((p) => p.stage === s).length} hint="U13 intake" tone={i === 3 ? "success" : i === 2 ? "accent" : undefined} />
        ))}
      </div>
      <Notice tone="info">Partner clubs share data with parent consent. Check MLS NEXT and ECNL rules before contacting players.</Notice>
      <Panel title="Recently watched" action={<MoreLink href="/pipeline">Open pipeline</MoreLink>}>
        <div className="overflow-x-auto">
          <table className="tbl">
            <thead>
              <tr>
                <th>Player</th>
                <th>Club</th>
                <th>Age</th>
                <th>Position</th>
                <th>Stage</th>
                <th>Last seen</th>
              </tr>
            </thead>
            <tbody>
              {recent.map((p) => (
                <tr key={p.id}>
                  <td className="font-medium">{p.name}</td>
                  <td>{db.partnerClubs.find((c) => c.id === p.clubId)?.name}</td>
                  <td>{p.ageGroup}</td>
                  <td>
                    <PositionChip position={p.position} />
                  </td>
                  <td>
                    <Badge tone="info">{p.stage}</Badge>
                  </td>
                  <td className="whitespace-nowrap text-muted">
                    {relDay(p.lastSeen)} by {p.lastSeenBy}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Panel>
    </div>
  );
}

export function ParentDashboard() {
  const { db } = useApp();
  const child = playerById(db, db.demoPlayerId);
  const sessions = useUpcoming(6, ["training", "match", "studyHall"]);
  if (!child) return <Empty>No player is linked to this account.</Empty>;
  const report = db.reports.find((r) => r.playerId === child.id);
  const trip = db.trips.find((t) => t.team === child.team && t.roster.some((e) => e.playerId === child.id && e.role !== "notTraveling" && e.role !== "reserve"));
  const school = db.academics.find((a) => a.playerId === child.id);
  return (
    <div className="space-y-5">
      <Panel title="My child">
        <CardContent className="flex flex-wrap items-center gap-3">
          <div className="min-w-0 flex-1">
            <PlayerCell player={child} sub={`${child.team} · #${child.number} · ${child.school}`} />
          </div>
          <PositionChip position={child.position} />
          <StatusPill player={child} />
          {school ? <Badge tone={school.status === "onTrack" ? "success" : "accent"}>{school.status === "onTrack" ? "School: on track" : "School: needs support"}</Badge> : null}
        </CardContent>
        <p className="border-t border-line px-4 py-2 text-xs text-muted">Fictional player for demo purposes. Parents see status only, never other players.</p>
      </Panel>
      <div className="grid gap-5 lg:grid-cols-2">
        <Panel title={report ? `Latest report: ${fmtMonth(report.month)}` : "Latest report"}>
          <CardContent className="space-y-3">
            {report ? (
              <>
                <p className="text-sm leading-relaxed text-ink">{report.summary}</p>
                <p className="text-xs text-muted">From {report.coachName}, {child.team} Head Coach</p>
                <Button asChild>
                  <Link href={`/report/${child.id}`}>Read the full report</Link>
                </Button>
              </>
            ) : (
              <Empty>The first report will arrive at the end of the month.</Empty>
            )}
          </CardContent>
        </Panel>
        <Panel title="Upcoming schedule">
          {trip ? (
            <div className="border-b border-line px-4 py-3">
              <Notice tone="info">
                Away trip to {trip.venue} vs {trip.opponent}, {fmtDateLong(trip.date)}. Departure {trip.departTime}.
              </Notice>
            </div>
          ) : null}
          <SessionList sessions={sessions} />
        </Panel>
      </div>
    </div>
  );
}

export function PlayerDashboard() {
  const { db } = useApp();
  const me = playerById(db, db.demoPlayerId);
  const sessions = useUpcoming(4, ["training", "match", "gym"]);
  if (!me) return <Empty>No player profile found.</Empty>;
  const goals = db.focusAreas.filter((f) => f.playerId === me.id);
  const clips = db.clips.filter((c) => c.playerIds.includes(me.id)).slice(0, 4);
  const today = me.wellness[me.wellness.length - 1];
  const checkedIn = today && daysFromToday(today.date) === 0;
  return (
    <div className="space-y-5">
      <Notice tone="teal" icon={<Activity />}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span>{checkedIn ? "Wellness check-in logged for today. Update it any time before training." : "Daily check-in: sleep, soreness, energy and mood. Takes 20 seconds."}</span>
          <Button asChild size="sm" variant="teal">
            <Link href="/checkin">Check in</Link>
          </Button>
        </div>
      </Notice>
      <div className="grid gap-5 lg:grid-cols-2">
        <Panel title="My goals" action={<MoreLink href={`/players/${me.id}`}>Open my plan</MoreLink>}>
          <CardContent className="space-y-4">
            {goals.map((g) => (
              <div key={g.id}>
                <div className="mb-1 flex flex-wrap items-center justify-between gap-2">
                  <span className="text-sm font-medium text-ink">{g.title}</span>
                  <CornerTag corner={g.corner} />
                </div>
                <p className="mb-1.5 text-xs text-muted">{g.drill} · with {g.ownerName}</p>
                <div className="flex items-center gap-2">
                  <ProgressBar value={g.progress} label={`${g.title} progress`} />
                  <span className="w-9 text-right text-xs text-muted">{g.progress}%</span>
                </div>
              </div>
            ))}
          </CardContent>
        </Panel>
        <div className="space-y-5">
          <Panel title="My clips" action={<MoreLink href="/film">All clips</MoreLink>}>
            {clips.length === 0 ? <Empty>No clips yet.</Empty> : null}
            <ul className="divide-y divide-line">
              {clips.map((c) => (
                <li key={c.id} className="flex items-center gap-3 px-4 py-2.5">
                  <span className="flex h-10 w-16 shrink-0 items-center justify-center rounded-md bg-raised text-muted" aria-hidden="true">
                    <Play className="size-4" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <span className="block truncate text-sm text-ink">{c.title}</span>
                    <span className="block text-xs text-muted">
                      {c.source} · {c.duration} · {fmtDate(c.date)}
                    </span>
                  </div>
                </li>
              ))}
            </ul>
          </Panel>
          <Panel title="Next up">
            <SessionList sessions={sessions} />
          </Panel>
        </div>
      </div>
      <p className="text-xs text-muted">Attendance this season: {me.attendancePct}%. Goals complete on average: {pct(goals.reduce((n, g) => n + g.progress, 0), goals.length * 100)}%.</p>
    </div>
  );
}
