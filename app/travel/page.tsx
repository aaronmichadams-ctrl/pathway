"use client";

import Link from "next/link";
import { useState } from "react";
import { BellRing, CheckCircle2, Lock, Plus, Printer, TriangleAlert } from "lucide-react";
import { Empty, Notice, PageHeader, PlayerCell, PositionChip, ProgressBar, StatusPill } from "@/components/common";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogFooter } from "@/components/ui/dialog";
import { Field, Input, Select } from "@/components/ui/input";
import { TEAMS, type Dataset, type Player, type TeamKey, type Trip, type TripEntry, type TripRole } from "@/data/types";
import { fmtDateLong, isoIn, relDay } from "@/lib/dates";
import { computeBench, computeXI } from "@/lib/depth";
import { can } from "@/lib/permissions";
import { blockersFor, squadOf } from "@/lib/selectors";
import { useApp } from "@/lib/store";
import { cn } from "@/lib/utils";

const ROLE_LABEL: Record<TripRole, string> = { starter: "Starter", sub: "Sub", reserve: "Reserve", notTraveling: "Not traveling" };
const ROLE_ORDER: Record<TripRole, number> = { starter: 0, sub: 1, reserve: 2, notTraveling: 3 };
const traveling = (r: TripRole) => r === "starter" || r === "sub";

/** Starters and subs come straight from the depth chart. */
function rosterFromDepth(db: Dataset, team: TeamKey): TripEntry[] {
  const formation = db.depth[team].formation;
  const xi = computeXI(db, team, formation);
  const starters = new Set(xi.map((x) => x.player?.id));
  const subs = new Set(computeBench(db, team, formation, xi).map((p) => p.id));
  let n = 0;
  return squadOf(db, team).map((p) => {
    const role: TripRole = p.status === "injured" ? "notTraveling" : starters.has(p.id) ? "starter" : subs.has(p.id) ? "sub" : "reserve";
    const room = traveling(role) ? String(201 + Math.floor(n++ / 2)) : "";
    return { playerId: p.id, role, room, schoolExcused: false };
  });
}

function consentOf(db: Dataset, playerId: string): "onFile" | "missing" {
  const item = db.complianceItems.find((c) => c.requirementId === "pa-travel" && c.subjectId === playerId);
  return item && item.status === "overdue" ? "missing" : "onFile";
}

export default function TravelPage() {
  const { db, update, role, team, teamLock, toast } = useApp();
  const canManage = can(role, "manageTravel");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [open, setOpen] = useState(false);

  const trips = db.trips.filter((t) => team === "All" || t.team === team).sort((a, b) => (a.date < b.date ? -1 : 1));
  const trip = trips.find((t) => t.id === selectedId) ?? trips[0];
  const byId = new Map(db.players.map((p) => [p.id, p]));
  const locked = !canManage || !!trip?.finalized;

  const patchTrip = (id: string, fn: (t: Trip) => Trip) => update((d) => ({ ...d, trips: d.trips.map((t) => (t.id === id ? fn(t) : t)) }));
  const patchEntry = (playerId: string, change: Partial<TripEntry>) =>
    trip && patchTrip(trip.id, (t) => ({ ...t, roster: t.roster.map((e) => (e.playerId === playerId ? { ...e, ...change } : e)) }));

  const createTrip = (form: FormData) => {
    const tripTeam = String(form.get("team")) as TeamKey;
    const opponent = String(form.get("opponent") ?? "").trim();
    if (!opponent) return;
    const created: Trip = {
      id: `trip-${tripTeam}-${Date.now()}`,
      team: tripTeam,
      opponent,
      venue: "Away",
      date: String(form.get("date")) || isoIn(7),
      departTime: String(form.get("depart")) || "7:00 AM",
      spots: Math.max(11, Number(form.get("spots")) || 18),
      schoolDaysMissed: 1,
      classesMissed: 0,
      workRequestsReceived: 0,
      workRequestsPending: 0,
      roster: rosterFromDepth(db, tripTeam),
      finalized: false,
    };
    update((d) => ({ ...d, trips: [...d.trips, created] }));
    setSelectedId(created.id);
    setOpen(false);
    toast(`Trip created. Roster filled from the ${tripTeam} depth chart.`);
  };

  const header = (
    <PageHeader
      title="Travel"
      subtitle="Trip rosters built from the depth chart, with consent and compliance checked before anyone gets on the bus"
      actions={
        <Button onClick={() => setOpen(true)} disabled={!canManage} title={canManage ? undefined : "View only for this role"}>
          <Plus /> Create a trip
        </Button>
      }
    />
  );

  const dialog = (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent title="Create a trip" description="Starters and subs are selected from the current depth chart. You can adjust every row afterwards.">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            createTrip(new FormData(e.currentTarget));
          }}
          className="space-y-3"
        >
          <div className="grid grid-cols-2 gap-3">
            <Field label="Team" htmlFor="trip-team">
              <Select id="trip-team" name="team" defaultValue={teamLock ?? (team === "All" ? "U16" : team)} disabled={!!teamLock}>
                {TEAMS.filter((t) => !teamLock || t === teamLock).map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </Select>
              {teamLock ? <input type="hidden" name="team" value={teamLock} /> : null}
            </Field>
            <Field label="Spots available" htmlFor="trip-spots">
              <Input id="trip-spots" name="spots" type="number" min={11} max={30} defaultValue={18} />
            </Field>
          </div>
          <Field label="Opponent" htmlFor="trip-opponent">
            <Input id="trip-opponent" name="opponent" required placeholder="Opponent academy" />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Date" htmlFor="trip-date">
              <Input id="trip-date" name="date" type="date" defaultValue={isoIn(7)} required />
            </Field>
            <Field label="Departure time" htmlFor="trip-depart">
              <Input id="trip-depart" name="depart" defaultValue="7:00 AM" />
            </Field>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button type="submit">Create trip</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );

  if (!trip) {
    return (
      <>
        {header}
        <Card>
          <Empty>
            No trips planned for this team.{" "}
            {canManage ? (
              <button type="button" className="font-medium text-accent-text hover:underline" onClick={() => setOpen(true)}>
                Create a trip from the depth chart
              </button>
            ) : (
              <Link href="/calendar" className="font-medium text-accent-text hover:underline">
                Open the calendar
              </Link>
            )}
          </Empty>
        </Card>
        {dialog}
      </>
    );
  }

  const rows = trip.roster
    .map((entry) => ({ entry, player: byId.get(entry.playerId) }))
    .filter((r): r is { entry: TripEntry; player: Player } => !!r.player)
    .sort((a, b) => ROLE_ORDER[a.entry.role] - ROLE_ORDER[b.entry.role]);
  const going = rows.filter((r) => traveling(r.entry.role));
  const blockers = going.flatMap((r) => blockersFor(db, r.player.id, "travel").map((b) => ({ player: r.player, name: b.name, group: b.item.group })));
  const injuredGoing = going.filter((r) => r.player.status === "injured");
  const overSpots = going.length > trip.spots;
  const blockReason =
    blockers.length > 0
      ? `${blockers.length} open ${blockers.length === 1 ? "item blocks" : "items block"} travel`
      : injuredGoing.length > 0
        ? "An injured player is on the traveling list"
        : overSpots
          ? "More players selected than spots available"
          : null;
  const count = (r: TripRole) => rows.filter((x) => x.entry.role === r).length;

  const finalize = () => {
    patchTrip(trip.id, (t) => ({ ...t, finalized: true }));
    toast(`${trip.team} roster finalized for ${trip.opponent}.`);
  };

  return (
    <>
      {header}

      <div className="no-print mb-4 flex gap-2 overflow-x-auto pb-1" role="tablist" aria-label="Trips">
        {trips.map((t) => (
          <button
            key={t.id}
            type="button"
            role="tab"
            aria-selected={t.id === trip.id}
            onClick={() => setSelectedId(t.id)}
            className={cn(
              "min-w-52 shrink-0 rounded-xl border px-3 py-2.5 text-left",
              t.id === trip.id ? "border-accent bg-raised" : "border-line bg-surface hover:bg-raised",
            )}
          >
            <span className="flex items-center justify-between gap-2">
              <span className="font-display text-sm font-semibold text-ink">
                {t.team} at {t.opponent}
              </span>
              {t.finalized ? <Badge tone="success">Final</Badge> : <Badge tone="neutral">Draft</Badge>}
            </span>
            <span className="mt-0.5 block text-xs text-muted">
              {fmtDateLong(t.date)} · {relDay(t.date)}
            </span>
          </button>
        ))}
      </div>

      <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_20rem]">
        <Card className="print-plain min-w-0">
          <CardHeader>
            <div>
              <CardTitle>
                {trip.team} at {trip.opponent}
              </CardTitle>
              <CardDescription>
                {trip.venue} · {fmtDateLong(trip.date)} · Departure {trip.departTime} · {going.length} of {trip.spots} spots used
              </CardDescription>
            </div>
            <div className="no-print flex flex-wrap items-center gap-2">
              <Button variant="outline" size="sm" onClick={() => window.print()}>
                <Printer /> Export PDF
              </Button>
              <Button variant="outline" size="sm" disabled={!canManage} onClick={() => toast(`Travel details sent to ${going.length} families.`)}>
                <BellRing /> Notify parents
              </Button>
              {trip.finalized ? (
                <Button variant="secondary" size="sm" disabled={!canManage} onClick={() => patchTrip(trip.id, (t) => ({ ...t, finalized: false }))}>
                  Reopen
                </Button>
              ) : (
                <Button size="sm" variant="teal" disabled={!canManage || !!blockReason} title={blockReason ?? undefined} onClick={finalize}>
                  {blockReason ? <Lock /> : <CheckCircle2 />} Finalize
                </Button>
              )}
            </div>
          </CardHeader>
          <div className="overflow-x-auto">
            <table className="tbl">
              <caption className="sr-only">Travel roster</caption>
              <thead>
                <tr>
                  <th scope="col">No.</th>
                  <th scope="col">Player</th>
                  <th scope="col">Role</th>
                  <th scope="col">Status</th>
                  <th scope="col">Parent consent</th>
                  <th scope="col">Room</th>
                  <th scope="col">School excused</th>
                </tr>
              </thead>
              <tbody>
                {rows.map(({ entry, player }) => {
                  const consent = consentOf(db, player.id);
                  const out = !traveling(entry.role);
                  const injured = player.status === "injured";
                  return (
                    <tr key={player.id} className={cn(entry.role === "notTraveling" && "opacity-60")}>
                      <td className="font-display font-semibold">{player.number}</td>
                      <td>
                        <span className="flex items-center gap-2">
                          <PlayerCell player={player} sub={player.playingUpTo === trip.team ? `Playing up from ${player.team}` : undefined} />
                          <PositionChip position={player.position} />
                        </span>
                      </td>
                      <td>
                        <Select
                          aria-label={`Role for ${player.name}`}
                          value={entry.role}
                          disabled={locked || injured}
                          title={injured ? "Injured players do not travel" : undefined}
                          onChange={(e) => {
                            const next = e.target.value as TripRole;
                            patchEntry(player.id, { role: next, room: traveling(next) ? entry.room : "" });
                          }}
                          className="h-8 w-36 text-[13px]"
                        >
                          {(Object.keys(ROLE_LABEL) as TripRole[]).map((r) => (
                            <option key={r} value={r}>
                              {ROLE_LABEL[r]}
                            </option>
                          ))}
                        </Select>
                      </td>
                      <td>
                        <StatusPill player={player} />
                      </td>
                      <td>
                        {consent === "onFile" ? (
                          <Badge tone="success">
                            <CheckCircle2 aria-hidden="true" /> On file
                          </Badge>
                        ) : (
                          <Badge tone="danger">
                            <TriangleAlert aria-hidden="true" /> Missing
                          </Badge>
                        )}
                      </td>
                      <td>
                        <Input
                          aria-label={`Room for ${player.name}`}
                          value={entry.room}
                          disabled={locked || out}
                          placeholder={out ? "" : "Room"}
                          onChange={(e) => patchEntry(player.id, { room: e.target.value })}
                          className="h-8 w-20 text-[13px]"
                        />
                      </td>
                      <td>
                        <label className="flex items-center gap-2 text-[13px]">
                          <input
                            type="checkbox"
                            checked={entry.schoolExcused}
                            disabled={locked || out}
                            onChange={(e) => patchEntry(player.id, { schoolExcused: e.target.checked })}
                            className="size-4 accent-[#2cc5b0]"
                          />
                          <span className={entry.schoolExcused ? "text-ink" : "text-muted"}>{out ? "Not needed" : entry.schoolExcused ? "Excused" : "Pending"}</span>
                        </label>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Card>

        <div className="no-print space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Spots</CardTitle>
              <Badge tone={overSpots ? "danger" : "neutral"}>
                {going.length} of {trip.spots}
              </Badge>
            </CardHeader>
            <CardContent className="space-y-3">
              <ProgressBar value={(going.length / trip.spots) * 100} tone={overSpots ? "danger" : "teal"} label="Spots used" />
              <dl className="grid grid-cols-2 gap-x-3 gap-y-1.5 text-[13px]">
                {(Object.keys(ROLE_LABEL) as TripRole[]).map((r) => (
                  <div key={r} className="flex justify-between">
                    <dt className="text-muted">{ROLE_LABEL[r]}</dt>
                    <dd className="font-display font-semibold text-ink">{count(r)}</dd>
                  </div>
                ))}
              </dl>
              {!canManage ? <p className="text-xs text-muted">View only. Admin, the Director and the Head Coach manage travel.</p> : null}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Blockers</CardTitle>
              {blockReason ? <Badge tone="danger">Finalize blocked</Badge> : <Badge tone="success">Clear</Badge>}
            </CardHeader>
            <CardContent className="space-y-2">
              {!blockReason ? (
                <p className="flex items-center gap-2 text-sm text-ink">
                  <CheckCircle2 className="size-4 text-success" aria-hidden="true" />
                  {trip.finalized ? "Roster is final." : "Nothing is blocking this roster. Ready to finalize."}
                </p>
              ) : null}
              {blockers.map((b, i) => (
                <Notice key={`${b.player.id}-${i}`} tone="warning" icon={<TriangleAlert className="text-warning" aria-hidden="true" />}>
                  <p className="font-medium">
                    {b.player.name}: {b.name}
                  </p>
                  <p className="text-xs text-muted">{b.group === "parents" ? `Missing from ${b.player.guardianName}.` : "Overdue player item."} Blocks travel.</p>
                  {canManage && !trip.finalized ? (
                    <div className="mt-1.5 flex flex-wrap gap-1.5">
                      <Button size="sm" variant="outline" onClick={() => toast(`Reminder sent to ${b.player.guardianName}.`, "info")}>
                        Send reminder
                      </Button>
                      <Button size="sm" variant="ghost" onClick={() => patchEntry(b.player.id, { role: "notTraveling", room: "" })}>
                        Set not traveling
                      </Button>
                    </div>
                  ) : null}
                </Notice>
              ))}
              {injuredGoing.map((r) => (
                <Notice key={r.player.id} tone="danger" icon={<Lock className="text-danger" aria-hidden="true" />}>
                  <p className="font-medium">{r.player.name} is injured</p>
                  <p className="text-xs text-muted">Medical has not cleared him to travel.</p>
                </Notice>
              ))}
              {overSpots ? (
                <Notice tone="warning" icon={<TriangleAlert className="text-warning" aria-hidden="true" />}>
                  {going.length - trip.spots} more traveling than spots available. Move players to reserve.
                </Notice>
              ) : null}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>School</CardTitle>
            </CardHeader>
            <CardContent className="space-y-1 text-[13px]">
              <p className="text-ink">
                {trip.schoolDaysMissed} school {trip.schoolDaysMissed === 1 ? "day" : "days"} missed, {trip.classesMissed} classes across the squad.
              </p>
              <p className="text-muted">
                Teacher work requests: {trip.workRequestsReceived} received, {trip.workRequestsPending} pending.
              </p>
              <p className="text-muted">
                {going.filter((r) => r.entry.schoolExcused).length} of {going.length} traveling players excused by their school.
              </p>
            </CardContent>
          </Card>
        </div>
      </div>
      {dialog}
    </>
  );
}
