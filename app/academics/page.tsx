"use client";

import Link from "next/link";
import { useMemo } from "react";
import { BookOpen, Bus, Check, Cloud, Info, Laptop, TrendingDown, TrendingUp, Upload } from "lucide-react";
import { Empty, Kpi, Notice, PageHeader, PlayerCell } from "@/components/common";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import type { AcademicRecord, TimetableSlot } from "@/data/types";
import { fmtDateLong, relDay } from "@/lib/dates";
import { can } from "@/lib/permissions";
import { useApp } from "@/lib/store";
import { cn, pct } from "@/lib/utils";

function GpaTrend({ trend }: { trend: number[] }) {
  const first = trend[0];
  const last = trend[trend.length - 1];
  const up = last >= first;
  const w = 56;
  const h = 18;
  const min = Math.min(...trend) - 0.05;
  const max = Math.max(...trend) + 0.05;
  const pts = trend.map((v, i) => `${(i / (trend.length - 1)) * w},${h - ((v - min) / (max - min)) * h}`).join(" ");
  return (
    <span className="flex items-center gap-2 whitespace-nowrap">
      <svg width={w} height={h} aria-hidden="true">
        <polyline points={pts} fill="none" stroke={up ? "#2cc5b0" : "#ff6b6b"} strokeWidth="1.5" />
      </svg>
      <span className="tabular-nums text-ink">{last.toFixed(2)}</span>
      <span className={cn("flex items-center gap-0.5 text-xs", up ? "text-success" : "text-danger")}>
        {up ? <TrendingUp className="size-3.5" aria-hidden="true" /> : <TrendingDown className="size-3.5" aria-hidden="true" />}
        {up ? "Up" : "Down"} {Math.abs(last - first).toFixed(2)}
      </span>
    </span>
  );
}

const DAYS: TimetableSlot["day"][] = ["Mon", "Tue", "Wed", "Thu", "Fri"];
const SLOT_STYLE: Record<TimetableSlot["kind"], { cls: string; label: string }> = {
  class: { cls: "border-info/40 bg-info/10", label: "Class" },
  training: { cls: "border-teal/40 bg-teal/10", label: "Football" },
  studyHall: { cls: "border-success/40 bg-success/10", label: "Study hall" },
  travel: { cls: "border-accent/50 bg-accent/10", label: "Travel" },
};

export default function AcademicsPage() {
  const { db, update, role, visiblePlayers, team, toast } = useApp();
  const grades = can(role, "viewGrades");
  const isParent = role === "parent";
  const recById = useMemo(() => new Map(db.academics.map((a) => [a.playerId, a])), [db.academics]);
  const rows = visiblePlayers.map((p) => ({ p, a: recById.get(p.id) })).filter((x): x is { p: (typeof visiblePlayers)[number]; a: AcademicRecord } => !!x.a);

  const onTrack = rows.filter((r) => r.a.status === "onTrack").length;
  const need = rows.filter((r) => r.a.status === "needsSupport");
  const missing = rows.reduce((n, r) => n + r.a.missingAssignments, 0);
  const missingTravel = rows.reduce((n, r) => n + r.a.missingOnTravelDays, 0);
  const studyHall = rows.length ? Math.round(rows.reduce((n, r) => n + r.a.studyHallPct, 0) / rows.length) : 0;
  const trip = db.trips.find((t) => team === "All" || t.team === team) ?? db.trips[0];
  const src = (s: "ais" | "online" | "other") => rows.filter((r) => r.p.schoolSource === s).length;

  const approve = (playerId: string, name: string) => {
    update((d) => ({ ...d, academics: d.academics.map((a) => (a.playerId === playerId ? { ...a, supportPlanApproved: true } : a)) }));
    toast(`Support plan approved for ${name}.`);
  };

  const sessions = db.sessions
    .filter((s) => (team === "All" ? s.team === (trip?.team ?? "U16") : s.team === team) && s.date >= db.generatedFor)
    .slice(0, 8);

  return (
    <div>
      <PageHeader
        title="Academics"
        subtitle="Owned by Stewart Lathan, Player Welfare and Education Officer"
        actions={<Badge tone="teal">{team === "All" ? "All teams" : team}</Badge>}
      />

      {!grades ? (
        <div className="mb-4">
          <Notice icon={<Info />}>
            {isParent
              ? "You see school status for your own child only."
              : "Coaches see on track or needs support only. Grades, attendance and school records are visible to Education staff."}
          </Notice>
        </div>
      ) : null}

      {!isParent ? (
        <div className="mb-5 grid gap-3 xl:grid-cols-3">
          {[
            { icon: <Cloud />, name: "Atlanta International School", how: "Nightly sync, simulated", n: src("ais"), tone: "teal" as const },
            { icon: <Laptop />, name: "Online school", how: "Weekly progress export", n: src("online"), tone: "info" as const },
            { icon: <Upload />, name: "Other schools", how: "Report cards via parent upload", n: src("other"), tone: "neutral" as const },
          ].map((s) => (
            <Card key={s.name}>
              <CardContent className="flex items-center gap-3">
                <span className="flex size-9 items-center justify-center rounded-lg bg-raised text-muted [&_svg]:size-4" aria-hidden="true">
                  {s.icon}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate font-medium text-ink">{s.name}</p>
                  <Badge tone={s.tone}>{s.how}</Badge>
                </div>
                <div className="text-right">
                  <p className="font-display text-2xl font-semibold">{s.n}</p>
                  <p className="text-[11px] text-muted">players</p>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      ) : null}

      <div data-tour="academics-kpis" className="mb-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Kpi label="Players on track" value={onTrack} hint={`${pct(onTrack, rows.length)}% of ${rows.length}`} tone="success" icon={<Check />} />
        <Kpi label="Need support" value={need.length} hint="Active support plans below" tone="warning" icon={<BookOpen />} />
        {grades ? (
          <>
            <Kpi label="Missing assignments" value={missing} hint={`${missingTravel} link to travel days`} tone="info" icon={<Bus />} />
            <Kpi label="Study hall attendance" value={`${studyHall}%`} hint="Wednesday sessions, last 4 weeks" tone="teal" />
          </>
        ) : (
          <>
            <Kpi label="Missing assignments" value="Hidden" hint="Education staff only" />
            <Kpi label="Study hall attendance" value={`${studyHall}%`} hint="Wednesday sessions, last 4 weeks" tone="teal" />
          </>
        )}
      </div>

      {trip && !isParent ? (
        <div className="mb-5">
          <Notice tone="warning" icon={<Bus />}>
            <p className="font-medium">
              Travel alert: {trip.team} away to {trip.opponent}, {fmtDateLong(trip.date)} ({relDay(trip.date)})
            </p>
            <p className="text-muted">
              {trip.schoolDaysMissed} school {trip.schoolDaysMissed === 1 ? "day" : "days"} and {trip.classesMissed} classes missed across the squad. Teacher work requests:{" "}
              <span className="font-medium text-ink">{trip.workRequestsReceived} received</span>, <span className="font-medium text-ink">{trip.workRequestsPending} pending</span>.
            </p>
          </Notice>
        </div>
      ) : null}

      <Card className="mb-5">
        <CardHeader>
          <div>
            <CardTitle>{grades ? "Players needing support" : isParent ? "School status" : "Academic status"}</CardTitle>
            <CardDescription>
              {grades ? "GPA trend covers the last four grading periods. NCAA core courses are tracked for U16 and U18, out of 16." : "Status only for this role."}
            </CardDescription>
          </div>
        </CardHeader>
        <div className="overflow-x-auto">
          {grades ? (
            <table className="tbl">
              <thead>
                <tr>
                  <th>Player</th>
                  <th>School and grade</th>
                  <th>GPA trend</th>
                  <th>Attendance</th>
                  <th>Missing work</th>
                  <th>NCAA core</th>
                  <th>Support plan</th>
                </tr>
              </thead>
              <tbody>
                {need.map(({ p, a }) => (
                  <tr key={p.id}>
                    <td>
                      <PlayerCell player={p} href={`/players/${p.id}`} sub={p.team} />
                    </td>
                    <td>
                      <span className="block text-ink">{p.school}</span>
                      <span className="text-xs text-muted">Grade {p.grade}</span>
                    </td>
                    <td>
                      <GpaTrend trend={a.gpaTrend} />
                    </td>
                    <td className="tabular-nums">{a.attendancePct}%</td>
                    <td>
                      <span className="tabular-nums text-ink">{a.missingAssignments}</span>
                      <span className="block text-xs text-muted">{a.missingOnTravelDays} on travel days</span>
                    </td>
                    <td className="tabular-nums">{a.ncaaCoreCompleted !== undefined ? `${a.ncaaCoreCompleted} of 16` : <span className="text-xs text-muted">Not tracked yet</span>}</td>
                    <td className="min-w-56">
                      <span className="block text-ink">{a.supportPlan}</span>
                      <span className="mt-1 flex items-center gap-2">
                        {a.supportPlanApproved ? (
                          <Badge tone="success">Approved</Badge>
                        ) : (
                          <>
                            <Badge tone="warning">Awaiting approval</Badge>
                            {can(role, "approveAcademicPlans") ? (
                              <Button size="sm" variant="teal" onClick={() => approve(p.id, p.name)}>
                                <Check /> Approve
                              </Button>
                            ) : null}
                          </>
                        )}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : (
            <table className="tbl">
              <thead>
                <tr>
                  <th>Player</th>
                  <th>Team</th>
                  <th>School</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {[...rows]
                  .sort((x, y) => Number(x.a.status === "onTrack") - Number(y.a.status === "onTrack"))
                  .map(({ p, a }) => (
                    <tr key={p.id}>
                      <td>
                        <PlayerCell player={p} />
                      </td>
                      <td>{p.team}</td>
                      <td>{p.school}</td>
                      <td>{a.status === "onTrack" ? <Badge tone="success">On track</Badge> : <Badge tone="warning">Needs support</Badge>}</td>
                    </tr>
                  ))}
              </tbody>
            </table>
          )}
          {(grades ? need.length : rows.length) === 0 ? <Empty>
              {grades ? "No players need academic support right now. Nice work." : "No players to show for this view."}{" "}
              <Link href="/players" className="font-medium text-accent-text hover:underline">
                Open the player list
              </Link>
            </Empty> : null}
        </div>
      </Card>

      <div className="grid gap-5 xl:grid-cols-[3fr_2fr]">
        <Card>
          <CardHeader>
            <div>
              <CardTitle>Class timetable</CardTitle>
              <CardDescription>Sample school week next to football, with classes missed for travel.</CardDescription>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {Object.values(SLOT_STYLE).map((s) => (
                <span key={s.label} className={cn("rounded-md border px-1.5 py-0.5 text-[11px] text-ink", s.cls)}>
                  {s.label}
                </span>
              ))}
            </div>
          </CardHeader>
          <CardContent className="overflow-x-auto">
            <div className="grid min-w-[640px] grid-cols-5 gap-2">
              {DAYS.map((d) => (
                <div key={d}>
                  <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-muted">{d}</p>
                  <ul className="space-y-1.5">
                    {db.timetable
                      .filter((s) => s.day === d)
                      .map((s) => (
                        <li key={s.time + s.label} className={cn("rounded-lg border px-2 py-1.5", SLOT_STYLE[s.kind].cls)}>
                          <span className="block text-[11px] text-muted">
                            {s.time} · {SLOT_STYLE[s.kind].label}
                          </span>
                          <span className="block text-[13px] text-ink">{s.label}</span>
                        </li>
                      ))}
                  </ul>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <div>
              <CardTitle>Training calendar</CardTitle>
              <CardDescription>Next sessions for {team === "All" ? (trip?.team ?? "U16") : team}</CardDescription>
            </div>
          </CardHeader>
          <ul className="divide-y divide-line">
            {sessions.map((s) => (
              <li key={s.id} className="flex items-center justify-between gap-3 px-4 py-2.5">
                <div className="min-w-0">
                  <p className="truncate text-sm text-ink">{s.title}</p>
                  <p className="text-xs text-muted">
                    {fmtDateLong(s.date)} · {s.time} · {s.location}
                  </p>
                </div>
                <Badge tone={s.type === "match" ? "accent" : s.type === "studyHall" ? "success" : "teal"}>
                  {s.type === "studyHall" ? "Study hall" : s.type[0].toUpperCase() + s.type.slice(1)}
                </Badge>
              </li>
            ))}
            {sessions.length === 0 ? (
              <li>
                <Empty>
                  No sessions scheduled this week.{" "}
                  <Link href="/calendar" className="font-medium text-accent-text hover:underline">
                    Open the calendar
                  </Link>
                </Empty>
              </li>
            ) : null}
          </ul>
        </Card>
      </div>
    </div>
  );
}
