"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useState } from "react";
import {
  Bar, BarChart, CartesianGrid, Cell, Line, LineChart, ReferenceArea, ResponsiveContainer, Tooltip, XAxis, YAxis,
} from "recharts";
import { ArrowLeft, CalendarClock, CheckCircle2, ClipboardList, FileText, HeartHandshake, Plus, ShieldAlert, ShieldCheck, ThumbsUp, Target, TrendingUp } from "lucide-react";
import {
  RTP_STAGES, SOURCE_LABEL, type Corner, type Observation, type ObservationSource, type Player, type WelfareCheckin,
} from "@/data/types";
import { principleFor } from "@/data/principles";
import { ageOn, fmtDate, isoIn, relDay } from "@/lib/dates";
import { allowedCorners, can, canOpen } from "@/lib/permissions";
import { activeInjury, attendanceSummary, blockersFor, STATUS_LABEL, welfareStatus } from "@/lib/selectors";
import { useApp } from "@/lib/store";
import { cn } from "@/lib/utils";
import { Avatar, CornerTag, Empty, NoAccess, Notice, PositionChip, ProgressBar, StatusPill } from "@/components/common";
import { ClipCard } from "@/components/film/ClipCard";
import { LinkClipDialog } from "@/components/film/LinkClipDialog";
import { PrincipleChip } from "@/components/methodology/PrincipleChip";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogFooter, DialogTrigger } from "@/components/ui/dialog";
import { Field, Input, Select, Textarea } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

const TOOLTIP_STYLE = { background: "#1c2a3d", border: "1px solid #2a3a50", borderRadius: 8, color: "#eef2f6", fontSize: 12 };
const AXIS = { fill: "#a3b1c2", fontSize: 11 };

function InfoCard({ label, value, hint }: { label: string; value: React.ReactNode; hint?: string }) {
  return (
    <div className="rounded-xl border border-line bg-surface p-3.5">
      <p className="text-[11px] font-semibold uppercase tracking-wider text-muted">{label}</p>
      <div className="mt-1 font-display text-lg font-semibold text-ink">{value}</div>
      {hint ? <p className="mt-0.5 text-xs text-muted">{hint}</p> : null}
    </div>
  );
}

/* ------------------------------ Overview ------------------------------ */

function Overview({ player }: { player: Player }) {
  const { db, role } = useApp();
  const academic = db.academics.find((a) => a.playerId === player.id);
  const showSchool = can(role, "viewAcademicStatus") || can(role, "viewGrades");
  const data = player.load.map((w) => ({ week: fmtDate(w.weekOf), minutes: w.minutes, reduced: w.reduced }));
  const anyReduced = player.load.some((w) => w.reduced);
  const att = attendanceSummary(db, player.id);
  const welfare = welfareStatus(db, player.id);
  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        <InfoCard label="Team" value={player.team} hint={player.playingUpTo ? `Playing up with ${player.playingUpTo}` : `Shirt number ${player.number}`} />
        <InfoCard label="Position" value={<PositionChip position={player.position} className="text-sm" />} hint={`Line: ${player.line}`} />
        <InfoCard label="Dominant foot" value={player.foot} />
        <InfoCard label="Birth quarter" value={`Q${player.birthQuarter}`} hint={`Born ${fmtDate(player.birthDate, { month: "short", day: "numeric", year: "numeric" })}, age ${ageOn(player.birthDate)}`} />
        <InfoCard
          label="Growth status"
          value={player.growthPhase ? <span className="text-accent-text">Growth phase</span> : "Steady"}
          hint={player.growthPhase ? "Training load reduced" : "No load change needed"}
        />
        <InfoCard
          label="School status"
          value={
            !showSchool ? (
              <span className="text-muted">Restricted</span>
            ) : academic?.status === "needsSupport" ? (
              <span className="text-warning">Needs support</span>
            ) : (
              <span className="text-success">On track</span>
            )
          }
          hint={showSchool ? `${player.school}, grade ${player.grade}` : "Visible to Education staff"}
        />
        <InfoCard
          label="Training attendance"
          value={att.total ? `${att.attended} of ${att.total}` : "No sessions yet"}
          hint={att.total ? `${att.pct}% of team training in the last 4 weeks` : "Attendance appears after the first session"}
        />
        <InfoCard
          label="Welfare"
          value={welfare === "Follow-up scheduled" ? <span className="text-info">Follow-up scheduled</span> : "No action needed"}
          hint={can(role, "viewWelfare") ? "Check-in notes are on the Welfare tab" : "Notes are visible to welfare staff only"}
        />
      </div>
      <Card>
        <CardHeader>
          <div>
            <CardTitle>Training load, last 6 weeks</CardTitle>
            <CardDescription>Total training and match minutes per week. The current week is still in progress.</CardDescription>
          </div>
          <div className="flex flex-wrap items-center gap-3 text-xs text-muted">
            <span className="flex items-center gap-1.5">
              <span className="size-2.5 rounded-sm bg-teal" aria-hidden="true" /> Normal load
            </span>
            <span className="flex items-center gap-1.5">
              <span className="size-2.5 rounded-sm bg-accent" aria-hidden="true" /> Reduced for growth phase
            </span>
          </div>
        </CardHeader>
        <CardContent>
          <div className="h-56" role="img" aria-label={`Weekly training minutes: ${data.map((d) => `${d.week} ${d.minutes}${d.reduced ? " reduced" : ""}`).join(", ")}`}>
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
                <CartesianGrid stroke="#2a3a50" vertical={false} />
                <XAxis dataKey="week" tick={AXIS} axisLine={{ stroke: "#2a3a50" }} tickLine={false} />
                <YAxis tick={AXIS} axisLine={false} tickLine={false} />
                <Tooltip
                  cursor={{ fill: "rgba(255,255,255,0.04)" }}
                  contentStyle={TOOLTIP_STYLE}
                  formatter={(v, _n, item) => [`${v} min${(item.payload as { reduced?: boolean }).reduced ? " (reduced)" : ""}`, "Load"]}
                />
                <Bar dataKey="minutes" radius={[4, 4, 0, 0]} isAnimationActive={false}>
                  {data.map((d) => (
                    <Cell key={d.week} fill={d.reduced ? "#ff7a3d" : "#2cc5b0"} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
          {anyReduced ? (
            <p className="mt-2 text-xs text-muted">
              Orange weeks: load deliberately reduced by Performance staff while {player.firstName} is in a growth phase.
            </p>
          ) : null}
        </CardContent>
      </Card>
    </div>
  );
}

/* --------------------------- Development plan -------------------------- */

function DevelopmentPlan({ player }: { player: Player }) {
  const { db, update, role, persona, toast } = useApp();
  const areas = db.focusAreas.filter((f) => f.playerId === player.id);
  const mayApprove = (ownerId: string) =>
    can(role, "approvePlans") && (role === "director" || (role === "gkCoach" && player.position === "GK") || (role === "idp" && ownerId === persona.staffId));
  const approve = (id: string) => {
    update((d) => ({ ...d, focusAreas: d.focusAreas.map((f) => (f.id === id ? { ...f, approved: true } : f)) }));
    toast("Focus area approved");
  };
  return (
    <div className="space-y-3">
      <p className="text-sm text-muted">
        {role === "player"
          ? "Your three goals for this block. Each one has a drill and a coach who owns it with you."
          : `Three focus areas for this block. Plan last updated ${player.planUpdatedDaysAgo} days ago.`}
      </p>
      <div className="grid gap-3 lg:grid-cols-3">
        {areas.map((f) => {
          const clips = db.clips.filter((c) => c.focusAreaId === f.id).length;
          return (
            <Card key={f.id}>
              <CardContent className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <CornerTag corner={f.corner} />
                  {f.approved ? (
                    <Badge tone="success">
                      <CheckCircle2 aria-hidden="true" /> Approved
                    </Badge>
                  ) : (
                    <Badge tone="warning">Awaiting approval</Badge>
                  )}
                </div>
                <h3 className="flex items-start gap-2 font-display text-base font-semibold text-ink">
                  <Target className="mt-0.5 size-4 shrink-0 text-accent-text" aria-hidden="true" />
                  {f.title}
                </h3>
                {f.principleId ? <PrincipleChip principleId={f.principleId} /> : null}
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-muted">Assigned drill</p>
                  <p className="mt-0.5 text-sm text-ink">{f.drill}</p>
                </div>
                <div>
                  <div className="mb-1 flex items-center justify-between text-xs text-muted">
                    <span>Progress</span>
                    <span className="font-medium text-ink">{f.progress}%</span>
                  </div>
                  <ProgressBar value={f.progress} label={`Progress on ${f.title}`} />
                </div>
                <div className="flex items-center justify-between gap-2 border-t border-line pt-3">
                  <span className="flex min-w-0 items-center gap-2 text-xs text-muted">
                    <Avatar name={f.ownerName} size={22} />
                    <span className="truncate">Owner: {f.ownerName}</span>
                  </span>
                  <span className="shrink-0 text-xs text-muted">
                    {clips} {clips === 1 ? "clip" : "clips"}
                  </span>
                </div>
                {!f.approved && mayApprove(f.ownerId) ? (
                  <Button size="sm" variant="teal" className="w-full" onClick={() => approve(f.id)}>
                    <ThumbsUp /> Approve focus area
                  </Button>
                ) : null}
              </CardContent>
            </Card>
          );
        })}
      </div>
      {areas.length === 0 ? (
        <Card>
          <Empty>No focus areas yet. The Head Coach sets three at the next plan review.</Empty>
        </Card>
      ) : null}
    </div>
  );
}

/* ----------------------------- Observations ---------------------------- */

function AddObservation({ player }: { player: Player }) {
  const { update, role, persona, toast } = useApp();
  const corners = allowedCorners(role);
  const [open, setOpen] = useState(false);
  const [corner, setCorner] = useState<Corner>(corners[0] ?? "technical");
  const [sentiment, setSentiment] = useState<"positive" | "focus">("positive");
  const [source, setSource] = useState<ObservationSource>("session");
  const [text, setText] = useState("");
  if (!can(role, "addObservation") || corners.length === 0) return null;

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!text.trim()) return;
    const obs: Observation = {
      id: `obs-${player.id}-new-${text.length}-${text.trim().slice(0, 12)}`,
      playerId: player.id,
      authorId: persona.staffId ?? "",
      authorName: persona.name,
      authorRole: persona.title,
      corner: corners.includes(corner) ? corner : corners[0],
      source,
      sentiment,
      text: text.trim(),
      date: isoIn(0),
      principleId: principleFor(text),
    };
    update((d) => ({
      ...d,
      observations: [obs, ...d.observations.filter((o) => o.id !== obs.id)],
      players: d.players.map((p) => (p.id === player.id ? { ...p, lastLoggedDaysAgo: 0 } : p)),
    }));
    toast(`Observation saved to ${player.name}'s timeline`);
    setText("");
    setOpen(false);
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button size="sm">
          <Plus /> Add observation
        </Button>
      </DialogTrigger>
      <DialogContent title="Add observation" description={`For ${player.name}. Logged as ${persona.name}.`}>
        <form onSubmit={submit} className="space-y-3">
          <div className="grid gap-3 sm:grid-cols-3">
            <Field label="Corner" htmlFor="obs-corner">
              <Select id="obs-corner" value={corner} onChange={(e) => setCorner(e.target.value as Corner)}>
                {corners.map((c) => (
                  <option key={c} value={c}>
                    {c[0].toUpperCase() + c.slice(1)}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Type" htmlFor="obs-sentiment">
              <Select id="obs-sentiment" value={sentiment} onChange={(e) => setSentiment(e.target.value as "positive" | "focus")}>
                <option value="positive">Positive</option>
                <option value="focus">Focus</option>
              </Select>
            </Field>
            <Field label="Source" htmlFor="obs-source">
              <Select id="obs-source" value={source} onChange={(e) => setSource(e.target.value as ObservationSource)}>
                <option value="session">Session</option>
                <option value="video">Match video</option>
                <option value="wellness">Wellness check</option>
              </Select>
            </Field>
          </div>
          <Field label="Note" htmlFor="obs-text">
            <Textarea id="obs-text" required value={text} onChange={(e) => setText(e.target.value)} placeholder="What did you see, and what should happen next?" />
          </Field>
          <p className="text-xs text-muted">Your role can add notes for: {corners.join(", ")}.</p>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button type="submit">Save observation</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function Observations({ player }: { player: Player }) {
  const { db } = useApp();
  const [corner, setCorner] = useState("all");
  const all = db.observations.filter((o) => o.playerId === player.id).sort((a, b) => (a.date < b.date ? 1 : -1));
  const list = all.filter((o) => corner === "all" || o.corner === corner);
  return (
    <div className="space-y-3" data-tour="profile-observations">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <Field label="Corner" htmlFor="obs-filter" className="w-48">
          <Select id="obs-filter" value={corner} onChange={(e) => setCorner(e.target.value)}>
            <option value="all">All corners</option>
            <option value="technical">Technical</option>
            <option value="tactical">Tactical</option>
            <option value="physical">Physical</option>
            <option value="psychological">Psychological</option>
          </Select>
        </Field>
        <AddObservation player={player} />
      </div>
      {list.length === 0 ? (
        <Card>
          <Empty>{all.length === 0 ? "No observations yet. A 60 second voice note after training starts the timeline." : "No observations in this corner yet. Choose All corners to see the full timeline."}</Empty>
        </Card>
      ) : (
        <ol className="relative space-y-3 border-l border-line pl-5">
          {list.map((o) => (
            <li key={o.id} className="relative">
              <span
                aria-hidden="true"
                className={cn("absolute -left-[26px] top-4 size-3 rounded-full border-2 border-bg", o.sentiment === "positive" ? "bg-success" : "bg-accent")}
              />
              <Card>
                <CardContent className="space-y-2 p-3.5">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <CornerTag corner={o.corner} />
                    <Badge tone={o.sentiment === "positive" ? "success" : "accent"}>{o.sentiment === "positive" ? "Positive" : "Focus"}</Badge>
                    <Badge>{SOURCE_LABEL[o.source]}</Badge>
                    <PrincipleChip principleId={o.principleId} />
                    <span className="ml-auto text-xs text-muted">
                      {fmtDate(o.date)} · {relDay(o.date)}
                    </span>
                  </div>
                  <p className="text-sm text-ink">{o.text}</p>
                  <p className="flex items-center gap-2 text-xs text-muted">
                    <Avatar name={o.authorName} size={20} />
                    <span>
                      {o.authorName}, {o.authorRole}
                    </span>
                  </p>
                </CardContent>
              </Card>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}

/* --------------------------------- Film -------------------------------- */

function FilmTab({ player }: { player: Player }) {
  const { db, role } = useApp();
  const clips = db.clips.filter((c) => c.playerIds.includes(player.id));
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-muted">
          {clips.length} {clips.length === 1 ? "clip" : "clips"} tagged to {role === "player" ? "you" : player.firstName}.
        </p>
        <LinkClipDialog playerId={player.id} />
      </div>
      {clips.length === 0 ? (
        <Card>
          <Empty>No clips linked yet. Use Link clip to attach one from Hudl, Veo or an upload.</Empty>
        </Card>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {clips.map((c) => (
            <ClipCard key={c.id} clip={c} db={db} showPlayers={false} />
          ))}
        </div>
      )}
    </div>
  );
}

/* ---------------------------- Health and load --------------------------- */

function StatusOnly({ player }: { player: Player }) {
  return (
    <Card>
      <CardContent className="space-y-2">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-sm text-muted">Availability</span>
          <StatusPill player={player} />
          {player.growthPhase ? (
            <Badge tone="accent">
              <TrendingUp aria-hidden="true" /> Growth phase, load reduced
            </Badge>
          ) : null}
        </div>
        <p className="text-sm text-muted">
          Your role sees availability status only. Injury detail, load data, growth measurements and wellness scores are visible to Medical and Performance staff.
        </p>
      </CardContent>
    </Card>
  );
}

function HealthTab({ player }: { player: Player }) {
  const { db, role } = useApp();
  if (!can(role, "viewMedicalDetail")) return <StatusOnly player={player} />;
  const injury = activeInjury(db, player.id);
  const alerts = db.alerts.filter((a) => a.playerId === player.id && a.status === "open");
  const growth = player.measures.map((m) => ({ month: fmtDate(m.date, { month: "short" }), date: m.date, height: m.heightCm, weight: m.weightKg }));
  const heights = growth.map((g) => g.height);
  const bandStart = growth[Math.max(0, growth.length - 4)]?.month;
  const bandEnd = growth[growth.length - 1]?.month;
  const avg = (k: "sleep" | "soreness" | "mood") => (player.wellness.reduce((a, w) => a + w[k], 0) / Math.max(1, player.wellness.length)).toFixed(1);
  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <InfoCard label="Availability" value={<StatusPill player={player} />} hint={player.minutesCap ? `Match cap ${player.minutesCap} minutes` : undefined} />
        <InfoCard label="Height" value={`${heights[heights.length - 1]} cm`} hint={`${player.growthRateCmPerMonth.toFixed(2)} cm per month`} />
        <InfoCard label="Weight" value={`${growth[growth.length - 1]?.weight} kg`} />
        <InfoCard label="Open prevention alerts" value={alerts.length} hint={alerts.length ? "Review on Health and load" : "None open"} />
      </div>

      {injury ? (
        <Card>
          <CardHeader>
            <div>
              <CardTitle>Current injury: {injury.bodyArea}</CardTitle>
              <CardDescription>
                {injury.mechanism}. Logged {fmtDate(injury.date)} by {injury.loggedBy}. Estimated return {fmtDate(injury.estimatedReturn)} ({relDay(injury.estimatedReturn)}).
              </CardDescription>
            </div>
            <Badge tone="danger">Return to play: {RTP_STAGES[injury.stage]}</Badge>
          </CardHeader>
          <CardContent>
            <ol className="grid grid-cols-2 gap-2 sm:grid-cols-4" aria-label="Return to play stages">
              {RTP_STAGES.map((s, i) => (
                <li key={s} aria-current={i === injury.stage ? "step" : undefined}>
                  <span className={cn("block h-2 rounded-full", i < injury.stage ? "bg-teal" : i === injury.stage ? "bg-accent" : "bg-raised")} />
                  <span className={cn("mt-1 block text-xs", i === injury.stage ? "font-semibold text-ink" : "text-muted")}>
                    {i + 1}. {s}
                    {i < injury.stage ? " (done)" : i === injury.stage ? " (current)" : ""}
                  </span>
                </li>
              ))}
            </ol>
          </CardContent>
        </Card>
      ) : null}

      {alerts.length ? (
        <Notice tone="warning" icon={<ShieldAlert />}>
          <p className="font-medium">Prevention alerts. Suggestions only. Staff approve every change.</p>
          <ul className="mt-1 list-disc space-y-0.5 pl-4 text-sm">
            {alerts.map((a) => (
              <li key={a.id}>
                {a.detail} Suggested: {a.suggestion}
              </li>
            ))}
          </ul>
        </Notice>
      ) : null}

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <div>
              <CardTitle>Growth tracker</CardTitle>
              <CardDescription>
                Height over 8 monthly measurements.{player.growthPhase ? " The shaded band marks the current growth phase." : " No growth phase detected."}
              </CardDescription>
            </div>
          </CardHeader>
          <CardContent>
            <div className="h-56" role="img" aria-label={`Height by month: ${growth.map((g) => `${g.month} ${g.height} cm`).join(", ")}`}>
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={growth} margin={{ top: 8, right: 12, left: -12, bottom: 0 }}>
                  <CartesianGrid stroke="#2a3a50" vertical={false} />
                  <XAxis dataKey="month" tick={AXIS} axisLine={{ stroke: "#2a3a50" }} tickLine={false} />
                  <YAxis tick={AXIS} axisLine={false} tickLine={false} domain={[Math.floor(Math.min(...heights) - 1), Math.ceil(Math.max(...heights) + 1)]} />
                  <Tooltip contentStyle={TOOLTIP_STYLE} formatter={(v) => [`${v} cm`, "Height"]} />
                  {player.growthPhase && bandStart && bandEnd ? (
                    <ReferenceArea x1={bandStart} x2={bandEnd} fill="#ff7a3d" fillOpacity={0.14} stroke="#ff7a3d" strokeOpacity={0.4} label={{ value: "Growth phase", fill: "#ff7a3d", fontSize: 11, position: "insideTop" }} />
                  ) : null}
                  <Line type="monotone" dataKey="height" stroke="#8db4ff" strokeWidth={2} dot={{ r: 3, fill: "#8db4ff" }} isAnimationActive={false} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <div>
              <CardTitle>Wellness check-ins, last 7 days</CardTitle>
              <CardDescription>
                Scale of 1 to 5. Averages: sleep {avg("sleep")}, soreness {avg("soreness")}, mood {avg("mood")}.
              </CardDescription>
            </div>
          </CardHeader>
          <div className="overflow-x-auto">
            <table className="tbl">
              <thead>
                <tr>
                  <th scope="col">Day</th>
                  <th scope="col">Sleep</th>
                  <th scope="col">Soreness</th>
                  <th scope="col">Mood</th>
                </tr>
              </thead>
              <tbody>
                {[...player.wellness].reverse().map((w) => (
                  <tr key={w.date}>
                    <td>{fmtDate(w.date, { weekday: "short", month: "short", day: "numeric" })}</td>
                    <td className={w.sleep <= 2 ? "font-semibold text-warning" : ""}>{w.sleep} / 5{w.sleep <= 2 ? " low" : ""}</td>
                    <td className={w.soreness >= 4 ? "font-semibold text-danger" : ""}>{w.soreness} / 5{w.soreness >= 4 ? " high" : ""}</td>
                    <td className={w.mood <= 2 ? "font-semibold text-warning" : ""}>{w.mood} / 5{w.mood <= 2 ? " low" : ""}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      </div>
    </div>
  );
}

/* ------------------------------- Academics ----------------------------- */

function AcademicsTab({ player }: { player: Player }) {
  const { db, role } = useApp();
  const rec = db.academics.find((a) => a.playerId === player.id);
  const grades = can(role, "viewGrades");
  if (!grades && !can(role, "viewAcademicStatus")) return <NoAccess title="Academics are restricted" detail="Grades are visible to Player Welfare and Education staff." />;
  if (!rec) return <Empty>No school record on file.</Empty>;
  const status = rec.status === "needsSupport" ? <Badge tone="warning">Needs support</Badge> : <Badge tone="success">On track</Badge>;
  const source = player.schoolSource === "ais" ? "Nightly sync, simulated" : player.schoolSource === "online" ? "Online school" : "Parent upload";
  if (!grades) {
    return (
      <Card>
        <CardContent className="space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-sm text-muted">School status</span>
            {status}
          </div>
          <p className="text-sm text-ink">
            {player.school}, grade {player.grade}.
          </p>
          <p className="text-sm text-muted">Coaches see on track or needs support only. Grades and attendance detail stay with Education staff.</p>
        </CardContent>
      </Card>
    );
  }
  const gpa = rec.gpaTrend;
  const delta = gpa[gpa.length - 1] - gpa[0];
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2 text-sm">
        {status}
        <span className="text-ink">
          {player.school}, grade {player.grade}
        </span>
        <Badge>{source}</Badge>
      </div>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <InfoCard label="GPA" value={gpa[gpa.length - 1].toFixed(2)} hint={`${delta >= 0 ? "Up" : "Down"} ${Math.abs(delta).toFixed(2)} over 4 terms (${gpa.map((g) => g.toFixed(2)).join(", ")})`} />
        <InfoCard label="School attendance" value={`${rec.attendancePct}%`} />
        <InfoCard label="Missing assignments" value={rec.missingAssignments} hint={`${rec.missingOnTravelDays} linked to travel days`} />
        <InfoCard label="Study hall attendance" value={`${rec.studyHallPct}%`} />
      </div>
      {rec.ncaaCoreCompleted !== undefined ? (
        <Card>
          <CardContent>
            <div className="mb-1 flex items-center justify-between text-sm">
              <span className="text-ink">NCAA core courses</span>
              <span className="text-muted">{rec.ncaaCoreCompleted} of 16 completed</span>
            </div>
            <ProgressBar value={(rec.ncaaCoreCompleted / 16) * 100} tone="info" label="NCAA core courses completed" />
          </CardContent>
        </Card>
      ) : null}
      {rec.supportPlan ? (
        <Notice tone="warning" icon={<ClipboardList />}>
          <p className="font-medium">Support plan {rec.supportPlanApproved ? "(approved)" : "(awaiting approval)"}</p>
          <p>{rec.supportPlan}</p>
        </Notice>
      ) : null}
    </div>
  );
}

/* ------------------------------ Compliance ----------------------------- */

function ComplianceTab({ player }: { player: Player }) {
  const { db, role } = useApp();
  const blocked = (["training", "match", "travel"] as const).filter((w) => blockersFor(db, player.id, w).length > 0);
  const summary =
    blocked.length === 0 ? (
      <Notice tone="teal" icon={<ShieldCheck />}>
        Cleared to train, play and travel. No blocking items are open.
      </Notice>
    ) : (
      <Notice tone="danger" icon={<ShieldAlert />}>
        Blocked from: {blocked.join(", ")}. Open items must be cleared with the academy office.
      </Notice>
    );
  if (!can(role, "viewComplianceDetail")) {
    return (
      <div className="space-y-2">
        {summary}
        <p className="text-xs text-muted">Item detail is visible to Admin and the Academy Director.</p>
      </div>
    );
  }
  const items = db.complianceItems.filter((c) => c.subjectId === player.id && c.group !== "staff");
  const tone = { complete: "success", dueSoon: "warning", overdue: "danger", upcoming: "info" } as const;
  const label = { complete: "Complete", dueSoon: "Due soon", overdue: "Overdue", upcoming: "Upcoming" } as const;
  return (
    <div className="space-y-3">
      {summary}
      <Card>
        <div className="overflow-x-auto">
          <table className="tbl">
            <thead>
              <tr>
                <th scope="col">Requirement</th>
                <th scope="col">Owner</th>
                <th scope="col">Status</th>
                <th scope="col">Due</th>
                <th scope="col">Blocks</th>
              </tr>
            </thead>
            <tbody>
              {items.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-6 text-center text-muted">
                    No compliance items on file for this player.
                  </td>
                </tr>
              ) : null}
              {items.map((c) => {
                const req = db.requirements.find((r) => r.id === c.requirementId);
                return (
                  <tr key={c.id}>
                    <td className="text-ink">
                      {req?.name}
                      {req?.encouraged ? <span className="ml-1.5 text-xs text-muted">(encouraged)</span> : null}
                    </td>
                    <td>{c.group === "parents" ? `Parent: ${player.guardianName}` : "Player"}</td>
                    <td>
                      <Badge tone={tone[c.status]}>{label[c.status]}</Badge>
                    </td>
                    <td className="text-muted">
                      {fmtDate(c.due, { month: "short", day: "numeric", year: "numeric" })}
                    </td>
                    <td className="text-muted">{req?.blocks.length ? req.blocks.join(", ") : "Nothing"}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}

/* -------------------------------- Welfare ------------------------------ */

function AddWelfareCheckin({ player }: { player: Player }) {
  const { update, role, persona, toast } = useApp();
  const [open, setOpen] = useState(false);
  const [score, setScore] = useState(4);
  const [note, setNote] = useState("");
  const [followUp, setFollowUp] = useState("");
  if (!can(role, "addWelfare")) return null;

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!note.trim()) return;
    update((d) => {
      const entry: WelfareCheckin = {
        id: `wf-${player.id}-new-${d.welfareCheckins.length}`,
        playerId: player.id,
        date: isoIn(0),
        score,
        note: note.trim(),
        followUp: followUp || undefined,
        authorId: persona.staffId ?? "",
        authorName: persona.name,
      };
      return { ...d, welfareCheckins: [entry, ...d.welfareCheckins] };
    });
    toast(`Welfare check-in saved for ${player.name}`);
    setNote("");
    setFollowUp("");
    setScore(4);
    setOpen(false);
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button size="sm">
          <Plus /> Add check-in
        </Button>
      </DialogTrigger>
      <DialogContent title="Add welfare check-in" description={`For ${player.name}. Logged as ${persona.name}.`}>
        <form onSubmit={submit} className="space-y-3">
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="General wellbeing (1 to 5)" htmlFor="wf-score">
              <Select id="wf-score" value={score} onChange={(e) => setScore(Number(e.target.value))}>
                {[5, 4, 3, 2, 1].map((n) => (
                  <option key={n} value={n}>
                    {n} of 5
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Follow-up date (optional)" htmlFor="wf-follow">
              <Input id="wf-follow" type="date" min={isoIn(0)} value={followUp} onChange={(e) => setFollowUp(e.target.value)} />
            </Field>
          </div>
          <Field label="Note" htmlFor="wf-note">
            <Textarea id="wf-note" required value={note} onChange={(e) => setNote(e.target.value)} placeholder="Short, general note. For example: settling in well with the new group." />
          </Field>
          <p className="text-xs text-muted">Keep notes short and general. Detailed or sensitive information does not belong in Promesa.</p>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button type="submit">Save check-in</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function WelfareTab({ player }: { player: Player }) {
  const { db, role } = useApp();
  if (!can(role, "viewWelfare")) return <NoAccess title="Welfare notes are restricted" detail="Check-in notes are visible to the Psychologist, Player Welfare and Education, and the Academy Director." />;
  const list = db.welfareCheckins.filter((w) => w.playerId === player.id).sort((a, b) => (a.date < b.date ? 1 : -1));
  const status = welfareStatus(db, player.id);
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2 text-sm text-muted">
          <Badge tone={status === "Follow-up scheduled" ? "info" : "success"}>
            <HeartHandshake aria-hidden="true" /> Welfare: {status.toLowerCase()}
          </Badge>
          <span>Other staff see this status only, never the notes.</span>
        </div>
        <AddWelfareCheckin player={player} />
      </div>
      <Card>
        {list.length === 0 ? (
          <Empty>No welfare check-ins yet. Add one after the next routine conversation.</Empty>
        ) : (
          <div className="overflow-x-auto">
            <table className="tbl">
              <thead>
                <tr>
                  <th scope="col">Date</th>
                  <th scope="col">Wellbeing</th>
                  <th scope="col">Note</th>
                  <th scope="col">Follow-up</th>
                  <th scope="col">Author</th>
                </tr>
              </thead>
              <tbody>
                {list.map((w) => (
                  <tr key={w.id}>
                    <td className="whitespace-nowrap">
                      {fmtDate(w.date)} <span className="text-xs text-muted">· {relDay(w.date)}</span>
                    </td>
                    <td className="whitespace-nowrap font-medium text-ink">{w.score} of 5</td>
                    <td className="min-w-64 text-ink">{w.note}</td>
                    <td className="whitespace-nowrap">
                      {w.followUp ? (
                        <Badge tone={w.followUp >= db.generatedFor ? "info" : "neutral"}>
                          <CalendarClock aria-hidden="true" /> {fmtDate(w.followUp)}
                          {w.followUp >= db.generatedFor ? "" : " (done)"}
                        </Badge>
                      ) : (
                        <span className="text-muted">None needed</span>
                      )}
                    </td>
                    <td className="whitespace-nowrap text-muted">{w.authorName}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
      <p className="text-xs text-muted">Welfare check-ins are general wellbeing notes. They are not medical or clinical records.</p>
    </div>
  );
}

/* -------------------------------- Profile ------------------------------ */

type TabKey = "overview" | "plan" | "observations" | "film" | "health" | "academics" | "compliance" | "welfare";
const TAB_KEYS: TabKey[] = ["overview", "plan", "observations", "film", "health", "academics", "compliance", "welfare"];

export function PlayerProfile({ id }: { id: string }) {
  const { db, role } = useApp();
  const params = useSearchParams();
  const player = db.players.find((p) => p.id === id);
  if (!player) {
    return (
      <NoAccess
        title="Player not found"
        detail="This profile is not part of the current roster. It may belong to the sample roster or to an imported one."
      />
    );
  }

  const full = can(role, "viewFullProfile");
  const self = role === "player";
  const tabs: { key: TabKey; label: string; show: boolean }[] = [
    { key: "overview", label: "Overview", show: !self },
    { key: "plan", label: self ? "My goals" : "Development plan", show: full || self },
    { key: "observations", label: "Observations", show: full || role === "education" || role === "psychologist" },
    { key: "film", label: self ? "My clips" : "Film", show: full || self },
    { key: "health", label: "Health and load", show: !self && (full || can(role, "viewMedicalDetail")) },
    { key: "academics", label: "Academics", show: !self && role !== "medical" && role !== "psychologist" && (can(role, "viewGrades") || can(role, "viewAcademicStatus")) },
    { key: "compliance", label: "Compliance", show: !self && (full || can(role, "viewComplianceDetail")) && role !== "medical" },
    { key: "welfare", label: "Welfare", show: !self && can(role, "viewWelfare") },
  ];
  const shown = tabs.filter((t) => t.show);
  const wanted = params.get("tab") as TabKey | null;
  const initial = wanted && TAB_KEYS.includes(wanted) && shown.some((t) => t.key === wanted) ? wanted : shown[0]?.key;
  const welfare = welfareStatus(db, player.id);
  const injury = activeInjury(db, player.id);

  return (
    <div>
      {!self ? (
        <Link href="/players" className="mb-3 inline-flex items-center gap-1.5 text-sm text-muted hover:text-ink">
          <ArrowLeft className="size-4" aria-hidden="true" /> All players
        </Link>
      ) : null}
      <div className="mb-5 flex flex-wrap items-start justify-between gap-4 rounded-xl border border-line bg-surface p-4">
        <div className="flex min-w-0 items-center gap-4">
          <Avatar name={player.name} size={64} />
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="font-display text-2xl font-semibold text-ink">{player.name}</h1>
              <span className="font-display text-lg text-muted">#{player.number}</span>
            </div>
            <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
              <Badge>{player.team}</Badge>
              <PositionChip position={player.position} />
              <StatusPill player={player} />
              {player.growthPhase ? (
                <Badge tone="accent">
                  <TrendingUp aria-hidden="true" /> Growth phase
                </Badge>
              ) : null}
              {player.playingUpTo ? <Badge tone="info">Playing up with {player.playingUpTo}</Badge> : null}
              {player.idpAssigned ? <Badge tone="teal">IDP</Badge> : null}
            </div>
            <p className="mt-2 text-xs font-medium text-warning">Fictional player for demo purposes</p>
            {!self && role !== "parent" ? <p className="mt-1 text-xs text-muted">Welfare: {welfare.toLowerCase()}</p> : null}
            {injury && !can(role, "viewMedicalDetail") ? (
              <p className="mt-1 text-xs text-muted">{STATUS_LABEL.injured}. Expected back {relDay(injury.estimatedReturn)}.</p>
            ) : null}
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          {canOpen(role, "/staff-board", db) ? (
            <Button asChild variant="secondary">
              <Link href={`/staff-board?player=${player.id}`}>
                <ClipboardList /> Staff board
              </Link>
            </Button>
          ) : null}
          {canOpen(role, `/report/${player.id}`, db) ? (
            <Button asChild variant="outline">
              <Link href={`/report/${player.id}`}>
                <FileText /> Parent report
              </Link>
            </Button>
          ) : null}
        </div>
      </div>

      {shown.length === 0 ? (
        <NoAccess />
      ) : (
        <Tabs key={`${role}-${player.id}-${initial}`} defaultValue={initial}>
          <div data-tour="profile-tabs">
            <TabsList aria-label="Player profile sections">
              {shown.map((t) => (
                <TabsTrigger key={t.key} value={t.key}>
                  {t.label}
                </TabsTrigger>
              ))}
            </TabsList>
          </div>
          {shown.map((t) => (
            <TabsContent key={t.key} value={t.key}>
              {t.key === "overview" ? <Overview player={player} /> : null}
              {t.key === "plan" ? <DevelopmentPlan player={player} /> : null}
              {t.key === "observations" ? <Observations player={player} /> : null}
              {t.key === "film" ? <FilmTab player={player} /> : null}
              {t.key === "health" ? <HealthTab player={player} /> : null}
              {t.key === "academics" ? <AcademicsTab player={player} /> : null}
              {t.key === "compliance" ? <ComplianceTab player={player} /> : null}
              {t.key === "welfare" ? <WelfareTab player={player} /> : null}
            </TabsContent>
          ))}
        </Tabs>
      )}
    </div>
  );
}
