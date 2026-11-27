"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { Activity, Check, HeartPulse, Info, Plus, ShieldAlert, TriangleAlert, X } from "lucide-react";
import { CartesianGrid, Line, LineChart, ReferenceArea, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Empty, Kpi, Notice, PageHeader, PlayerCell, PositionChip, StatusPill } from "@/components/common";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogFooter } from "@/components/ui/dialog";
import { Field, Input, Select } from "@/components/ui/input";
import { ALERT_REASON_LABEL, RTP_STAGES, type Injury, type Player, type RtpStage, type TrainingItem } from "@/data/types";
import { approveAlert } from "@/lib/actions";
import { fmtDate, isoIn, relDay } from "@/lib/dates";
import { can } from "@/lib/permissions";
import { useApp } from "@/lib/store";
import { cn } from "@/lib/utils";

const BODY_AREAS = ["Hamstring", "Ankle", "Knee", "Groin", "Quadriceps", "Calf", "Hip", "Lower back", "Shoulder", "Wrist", "Head (concussion protocol)"];
const MECHANISMS = ["Sprinting, non-contact", "Change of direction, non-contact", "Tackle, contact", "Landing from a header", "Striking the ball", "Overuse during growth phase", "Collision"];

function RtpBar({ stage }: { stage: RtpStage }) {
  return (
    <div>
      <ol className="flex gap-1" aria-label={`Return to play stage ${stage + 1} of 4: ${RTP_STAGES[stage]}`}>
        {RTP_STAGES.map((s, i) => (
          <li key={s} className="min-w-0 flex-1">
            <div className={cn("h-1.5 rounded-full", i < stage ? "bg-teal" : i === stage ? "bg-accent" : "bg-raised")} />
            <span className={cn("mt-1 block truncate text-[10px]", i === stage ? "font-semibold text-ink" : "text-muted")}>{s}</span>
          </li>
        ))}
      </ol>
    </div>
  );
}

function LogInjuryDialog({ open, onOpenChange, players }: { open: boolean; onOpenChange: (o: boolean) => void; players: Player[] }) {
  const { update, persona, toast } = useApp();
  const candidates = players.filter((p) => p.status !== "injured");
  const [playerId, setPlayerId] = useState("");
  const [bodyArea, setBodyArea] = useState(BODY_AREAS[0]);
  const [mechanism, setMechanism] = useState(MECHANISMS[0]);
  const [date, setDate] = useState(isoIn(0));
  const [ret, setRet] = useState(isoIn(14));
  const pid = playerId || candidates[0]?.id || "";

  const save = () => {
    const p = players.find((x) => x.id === pid);
    if (!p) return;
    const stamp = Date.now();
    const injury: Injury = {
      id: `inj-${p.id}-${stamp}`,
      playerId: p.id,
      bodyArea,
      mechanism,
      date,
      estimatedReturn: ret,
      stage: 0,
      loggedBy: persona.name,
      active: true,
    };
    const item: TrainingItem = {
      id: `ti-${p.id}-inj-${stamp}`,
      playerId: p.id,
      raisedById: persona.staffId ?? "s-franklin",
      raisedByName: persona.name,
      role: "medical",
      corner: "physical",
      priority: "high",
      note: `Return to play: ${bodyArea}. Rehab only, no team training until cleared to the next stage.`,
      constraint: true,
      approved: false,
    };
    update((d) => ({
      ...d,
      injuries: [injury, ...d.injuries],
      players: d.players.map((x) => (x.id === p.id ? { ...x, status: "injured", minutesCap: undefined } : x)),
      trainingItems: [...d.trainingItems, item],
    }));
    toast(`Injury logged for ${p.name}. Depth chart and travel roster updated.`);
    setPlayerId("");
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent title="Log an injury" description="The player is locked out of the depth chart and travel roster until cleared.">
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Player" htmlFor="inj-player" className="sm:col-span-2">
            <Select id="inj-player" value={pid} onChange={(e) => setPlayerId(e.target.value)}>
              {candidates.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} ({p.team} {p.position})
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Body area" htmlFor="inj-area">
            <Select id="inj-area" value={bodyArea} onChange={(e) => setBodyArea(e.target.value)}>
              {BODY_AREAS.map((b) => (
                <option key={b}>{b}</option>
              ))}
            </Select>
          </Field>
          <Field label="Mechanism" htmlFor="inj-mech">
            <Select id="inj-mech" value={mechanism} onChange={(e) => setMechanism(e.target.value)}>
              {MECHANISMS.map((m) => (
                <option key={m}>{m}</option>
              ))}
            </Select>
          </Field>
          <Field label="Date of injury" htmlFor="inj-date">
            <Input id="inj-date" type="date" value={date} onChange={(e) => setDate(e.target.value)} />
          </Field>
          <Field label="Estimated return" htmlFor="inj-return">
            <Input id="inj-return" type="date" value={ret} onChange={(e) => setRet(e.target.value)} />
          </Field>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button onClick={save} disabled={!pid || !date || !ret}>
            Log injury
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function GrowthTracker({ players }: { players: Player[] }) {
  const sorted = useMemo(() => [...players].sort((a, b) => Number(b.growthPhase) - Number(a.growthPhase) || a.name.localeCompare(b.name)), [players]);
  const [sel, setSel] = useState("");
  const player = sorted.find((p) => p.id === sel) ?? sorted[0];
  if (!player) return <Empty>No players in view.</Empty>;
  const data = player.measures.map((m) => ({ date: fmtDate(m.date, { month: "short" }) + " " + m.date.slice(8), height: m.heightCm, weight: m.weightKg }));
  const first = player.measures[0];
  const last = player.measures[player.measures.length - 1];
  const min = Math.floor(Math.min(...data.map((d) => d.height)) - 1);
  const max = Math.ceil(Math.max(...data.map((d) => d.height)) + 1);
  return (
    <div>
      <div className="mb-3 flex flex-wrap items-end justify-between gap-3">
        <Field label="Player" htmlFor="growth-player" className="w-full sm:w-72">
          <Select id="growth-player" value={player.id} onChange={(e) => setSel(e.target.value)}>
            {sorted.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name} ({p.team}){p.growthPhase ? " · growth phase" : ""}
              </option>
            ))}
          </Select>
        </Field>
        <div className="flex flex-wrap items-center gap-2 text-xs text-muted">
          {player.growthPhase ? <Badge tone="info">Growth phase: load reduced</Badge> : <Badge tone="success">Steady growth</Badge>}
          <span>
            {last.heightCm} cm, up {(last.heightCm - first.heightCm).toFixed(1)} cm in 7 months ({player.growthRateCmPerMonth.toFixed(2)} cm per month now)
          </span>
        </div>
      </div>
      <div className="h-64" role="img" aria-label={`Height over time for ${player.name}, from ${first.heightCm} to ${last.heightCm} centimeters`}>
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={data} margin={{ top: 8, right: 12, bottom: 0, left: -12 }}>
            <CartesianGrid stroke="#2a3a50" vertical={false} />
            <XAxis dataKey="date" tick={{ fill: "#a3b1c2", fontSize: 11 }} stroke="#2a3a50" />
            <YAxis domain={[min, max]} tick={{ fill: "#a3b1c2", fontSize: 11 }} stroke="#2a3a50" unit=" cm" width={64} />
            <Tooltip contentStyle={{ background: "#1c2a3d", border: "1px solid #2a3a50", borderRadius: 8, color: "#eef2f6" }} formatter={(v) => [`${v} cm`, "Height"]} />
            {player.growthPhase ? (
              <ReferenceArea x1={data[3].date} x2={data[data.length - 1].date} fill="#ff7a3d" fillOpacity={0.14} label={{ value: "Growth phase", fill: "#ff7a3d", fontSize: 11, position: "insideTop" }} />
            ) : null}
            <Line type="monotone" dataKey="height" stroke="#2cc5b0" strokeWidth={2} dot={{ r: 3, fill: "#2cc5b0" }} isAnimationActive={false} />
          </LineChart>
        </ResponsiveContainer>
      </div>
      {player.growthPhase ? (
        <p className="mt-2 text-xs text-muted">The shaded band marks the months where growth rate passed 0.8 cm per month. Load is held about 30 percent below baseline during this window.</p>
      ) : null}
    </div>
  );
}

const avg = (ns: number[]) => (ns.length ? ns.reduce((a, b) => a + b, 0) / ns.length : 0);

export default function HealthPage() {
  const { db, update, role, visiblePlayers, toast, team, persona } = useApp();
  const [logOpen, setLogOpen] = useState(false);
  const full = can(role, "viewMedicalDetail");
  const ids = useMemo(() => new Set(visiblePlayers.map((p) => p.id)), [visiblePlayers]);
  const byId = useMemo(() => new Map(db.players.map((p) => [p.id, p])), [db.players]);

  if (!full) {
    return (
      <div>
        <PageHeader title="Health and load" subtitle={`Availability status for ${team === "All" ? "all teams" : team}`} />
        <div className="mb-4">
          <Notice icon={<Info />}>
            This role sees availability status only. Injury detail, load, growth and wellness data are visible to Medical and Performance staff.
          </Notice>
        </div>
        <Card>
          <div className="overflow-x-auto">
            <table className="tbl">
              <thead>
                <tr>
                  <th>Player</th>
                  <th>Team</th>
                  <th>Position</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {[...visiblePlayers]
                  .sort((a, b) => Number(a.status === "available") - Number(b.status === "available"))
                  .map((p) => (
                    <tr key={p.id}>
                      <td>
                        <PlayerCell player={p} />
                      </td>
                      <td>{p.team}</td>
                      <td>
                        <PositionChip position={p.position} />
                      </td>
                      <td>
                        <StatusPill player={p} />
                      </td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
          {visiblePlayers.length === 0 ? <Empty>No players in view for this role.</Empty> : null}
        </Card>
      </div>
    );
  }

  const injuries = db.injuries.filter((i) => ids.has(i.playerId));
  const activeInjuries = injuries.filter((i) => i.active);
  const alerts = db.alerts.filter((a) => ids.has(a.playerId));
  const openAlerts = alerts.filter((a) => a.status === "open");
  const count = (s: Player["status"]) => visiblePlayers.filter((p) => p.status === s).length;

  const advance = (inj: Injury) => {
    const next = Math.min(3, inj.stage + 1) as RtpStage;
    const p = byId.get(inj.playerId);
    update((d) => ({
      ...d,
      injuries: d.injuries.map((i) => (i.id === inj.id ? { ...i, stage: next, active: next < 3 } : i)),
      players: d.players.map((x) =>
        x.id === inj.playerId ? { ...x, status: next === 3 ? "available" : next >= 1 ? "modified" : "injured" } : x,
      ),
      trainingItems:
        next === 3 ? d.trainingItems.filter((t) => !(t.playerId === inj.playerId && t.constraint && t.role === "medical")) : d.trainingItems,
    }));
    toast(`${p?.name ?? "Player"} moved to ${RTP_STAGES[next]}.${next === 3 ? " Available for selection again." : ""}`);
  };

  const setAlert = (id: string, status: "approved" | "dismissed") => {
    const alert = alerts.find((a) => a.id === id);
    if (status === "approved") {
      update((d) => approveAlert(d, id, persona.staffId ? { id: persona.staffId, name: persona.name } : undefined));
      if (alert?.capMinutes) {
        toast(`Approved. ${byId.get(alert.playerId)?.name ?? "Player"} is capped at ${alert.capMinutes} match minutes. The depth chart and staff board are updated.`);
        return;
      }
    } else {
      update((d) => ({ ...d, alerts: d.alerts.map((a) => (a.id === id ? { ...a, status } : a)) }));
    }
    toast(status === "approved" ? "Suggestion approved. Coaches see the change on the staff board." : "Alert dismissed.", status === "approved" ? "success" : "info");
  };

  const wellnessRows = visiblePlayers
    .filter((p) => p.wellness.length)
    .map((p) => {
      const latest = p.wellness[p.wellness.length - 1];
      return {
        p,
        latest,
        sleep: avg(p.wellness.map((w) => w.sleep)),
        soreness: avg(p.wellness.map((w) => w.soreness)),
        mood: avg(p.wellness.map((w) => w.mood)),
      };
    })
    .sort((a, b) => b.latest.soreness - a.latest.soreness || a.latest.sleep - b.latest.sleep)
    .slice(0, 12);
  const flag = (bad: boolean, v: number) => (
    <span className={cn("tabular-nums", bad ? "font-semibold text-danger" : "text-ink")}>
      {v}
      {bad ? <span className="sr-only"> (flagged)</span> : null}
    </span>
  );

  return (
    <div>
      <PageHeader
        title="Health and load"
        subtitle={`${team === "All" ? "All teams" : team} · injuries, prevention alerts, growth and wellness`}
        actions={
          can(role, "logInjury") ? (
            <Button onClick={() => setLogOpen(true)}>
              <Plus /> Log an injury
            </Button>
          ) : null
        }
      />

      <div className="mb-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Kpi label="Available" value={count("available") + count("capped")} hint={`of ${visiblePlayers.length} players`} tone="success" icon={<Check />} />
        <Kpi label="Injured" value={count("injured")} hint="Locked out of selection" tone="danger" icon={<HeartPulse />} />
        <Kpi label="Modified training" value={count("modified")} hint="Includes growth-phase load reduction" tone="warning" icon={<Activity />} />
        <Kpi label="Prevention alerts" value={openAlerts.length} hint="Open, waiting for staff review" tone="info" icon={<ShieldAlert />} />
      </div>

      <div className="grid gap-5 xl:grid-cols-2">
        <Card>
          <CardHeader>
            <div>
              <CardTitle>Injury log</CardTitle>
              <CardDescription>Return to play stages are approved by Medical staff.</CardDescription>
            </div>
            <Badge tone="danger">{activeInjuries.length} active</Badge>
          </CardHeader>
          <ul className="divide-y divide-line">
            {injuries.length === 0 ? (
              <li>
                <Empty>
                  No injuries this week. Everyone in this group is available.
                  {can(role, "logInjury") ? (
                    <>
                      {" "}
                      <button type="button" className="font-medium text-accent-text hover:underline" onClick={() => setLogOpen(true)}>
                        Log an injury
                      </button>
                    </>
                  ) : null}
                </Empty>
              </li>
            ) : null}
            {injuries.map((inj) => {
              const p = byId.get(inj.playerId);
              if (!p) return null;
              return (
                <li key={inj.id} className="px-4 py-3">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <PlayerCell player={p} href={`/players/${p.id}`} sub={`${p.team} · ${p.position}`} />
                    <div className="flex items-center gap-2">
                      {inj.active ? <Badge tone="danger">Out</Badge> : <Badge tone="success">Cleared</Badge>}
                      {can(role, "advanceRtp") && inj.active ? (
                        <Button size="sm" variant="secondary" onClick={() => advance(inj)}>
                          Advance stage
                        </Button>
                      ) : null}
                    </div>
                  </div>
                  <p className="mt-2 text-sm text-ink">
                    {inj.bodyArea} <span className="text-muted">· {inj.mechanism}</span>
                  </p>
                  <p className="mb-2 text-xs text-muted">
                    Injured {fmtDate(inj.date)} · Estimated return {fmtDate(inj.estimatedReturn)} ({relDay(inj.estimatedReturn)}) · Logged by {inj.loggedBy}
                  </p>
                  <RtpBar stage={inj.stage} />
                </li>
              );
            })}
          </ul>
        </Card>

        <Card data-tour="alerts">
          <CardHeader>
            <div>
              <CardTitle>Prevention alerts</CardTitle>
              <CardDescription>Suggestions only. Staff approve every change.</CardDescription>
            </div>
            <Badge tone="info">{openAlerts.length} open</Badge>
          </CardHeader>
          <ul className="max-h-[640px] divide-y divide-line overflow-y-auto">
            {alerts.length === 0 ? (
              <li>
                <Empty>
                  No open alerts for this group.{" "}
                  <Link href="/players" className="font-medium text-accent-text hover:underline">
                    Review players
                  </Link>
                </Empty>
              </li>
            ) : null}
            {[...alerts]
              .sort(
                (a, b) =>
                  Number(a.status !== "open") - Number(b.status !== "open") || Number(b.severity === "high") - Number(a.severity === "high"),
              )
              .map((a) => {
                const p = byId.get(a.playerId);
                if (!p) return null;
                return (
                  <li key={a.id} className="px-4 py-3" data-tour={a.capMinutes && p.hero ? "hero-alert" : undefined}>
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <PlayerCell player={p} href={`/players/${p.id}`} sub={`${p.team} · ${p.position} · ${relDay(a.date)}`} />
                      <span className="flex flex-wrap items-center gap-1.5">
                        {a.severity === "high" ? (
                          <Badge tone="danger">
                            <TriangleAlert aria-hidden="true" /> High
                          </Badge>
                        ) : null}
                        <Badge tone="warning">Why: {ALERT_REASON_LABEL[a.reason]}</Badge>
                      </span>
                    </div>
                    <p className="mt-2 text-sm text-ink">{a.detail}</p>
                    <p className="mt-1 rounded-lg border border-line bg-raised px-2.5 py-2 text-sm text-ink">
                      <span className="mr-1 text-[11px] font-semibold uppercase tracking-wider text-muted">Suggested action</span>
                      {a.suggestion}
                    </p>
                    <div className="mt-2 flex items-center gap-2">
                      {a.status === "open" ? (
                        can(role, "approveAlerts") ? (
                          <>
                            <Button size="sm" variant="teal" onClick={() => setAlert(a.id, "approved")}>
                              <Check /> Approve
                            </Button>
                            <Button size="sm" variant="outline" onClick={() => setAlert(a.id, "dismissed")}>
                              <X /> Dismiss
                            </Button>
                          </>
                        ) : (
                          <span className="text-xs text-muted">Waiting for Performance or Medical review</span>
                        )
                      ) : (
                        <Badge tone={a.status === "approved" ? "success" : "neutral"}>{a.status === "approved" ? "Approved by staff" : "Dismissed"}</Badge>
                      )}
                    </div>
                  </li>
                );
              })}
          </ul>
        </Card>

        <Card>
          <CardHeader>
            <div>
              <CardTitle>Growth tracker</CardTitle>
              <CardDescription>Monthly height measurements with the growth-phase window.</CardDescription>
            </div>
          </CardHeader>
          <CardContent>
            <GrowthTracker players={visiblePlayers} />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <div>
              <CardTitle>Wellness check-in summary</CardTitle>
              <CardDescription>Scale of 1 to 5. Latest check-in and 7 day average. Highest soreness first.</CardDescription>
            </div>
          </CardHeader>
          <div className="overflow-x-auto">
            <table className="tbl">
              <thead>
                <tr>
                  <th>Player</th>
                  <th>Sleep</th>
                  <th>Soreness</th>
                  <th>Energy</th>
                  <th>Mood</th>
                  <th>7 day avg (sleep / soreness / mood)</th>
                </tr>
              </thead>
              <tbody>
                {wellnessRows.map(({ p, latest, sleep, soreness, mood }) => (
                  <tr key={p.id}>
                    <td>
                      <PlayerCell player={p} href={`/players/${p.id}`} sub={p.team} />
                    </td>
                    <td>{flag(latest.sleep <= 2, latest.sleep)}</td>
                    <td>{flag(latest.soreness >= 4, latest.soreness)}</td>
                    <td>{latest.energy ? flag(latest.energy <= 2, latest.energy) : <span className="text-muted">Not logged</span>}</td>
                    <td>{flag(latest.mood <= 2, latest.mood)}</td>
                    <td className="tabular-nums text-muted">
                      {sleep.toFixed(1)} / {soreness.toFixed(1)} / {mood.toFixed(1)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {wellnessRows.length === 0 ? (
            <Empty>
              No check-ins yet. Players check in from their phone each morning.{" "}
              <Link href="/reminders" className="font-medium text-accent-text hover:underline">
                Open reminders
              </Link>
            </Empty>
          ) : null}
        </Card>
      </div>

      <LogInjuryDialog open={logOpen} onOpenChange={setLogOpen} players={visiblePlayers} />
    </div>
  );
}
