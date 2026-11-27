"use client";

import Link from "next/link";
import { useState } from "react";
import { DndContext, KeyboardSensor, PointerSensor, closestCenter, useSensor, useSensors, type DragEndEvent } from "@dnd-kit/core";
import { SortableContext, arrayMove, rectSortingStrategy, sortableKeyboardCoordinates, useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { ArrowLeft, ArrowRight, ArrowRightLeft, GripVertical, Lock, Send } from "lucide-react";
import { Empty, Notice, PageHeader, PositionChip } from "@/components/common";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Select } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { FORMATIONS, LINE_OF, POSITIONS, TEAMS, type Formation, type Player, type Position, type TeamKey } from "@/data/types";
import { fmtDateLong } from "@/lib/dates";
import { computeBench, computeXI, ORDINAL } from "@/lib/depth";
import { can } from "@/lib/permissions";
import { useApp } from "@/lib/store";
import { cn } from "@/lib/utils";
import { isoIn } from "@/lib/dates";

const LINE_BG = { GK: "bg-pos-gk", DEF: "bg-pos-def", MID: "bg-pos-mid", ATT: "bg-pos-att" } as const;

function AvailabilityPills({ player, team }: { player: Player; team: TeamKey }) {
  return (
    <>
      {player.status === "injured" ? (
        <Badge tone="danger">
          <Lock aria-hidden="true" /> Injured
        </Badge>
      ) : null}
      {player.status === "capped" ? <Badge tone="warning">Capped {player.minutesCap ?? 45} min</Badge> : null}
      {player.status === "modified" ? <Badge tone="warning">Modified</Badge> : null}
      {player.playingUpTo === team ? <Badge tone="info">Playing up from {player.team}</Badge> : null}
    </>
  );
}

function DepthChip({
  player,
  team,
  rank,
  count,
  editable,
  onMove,
}: {
  player: Player;
  team: TeamKey;
  rank: number;
  count: number;
  editable: boolean;
  onMove: (dir: -1 | 1) => void;
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: player.id, disabled: !editable });
  const injured = player.status === "injured";
  return (
    <li
      ref={setNodeRef}
      data-tour={player.hero ? "hero-depth" : undefined}
      style={{ transform: CSS.Translate.toString(transform), transition }}
      className={cn(
        "flex min-w-52 flex-1 items-center gap-2 rounded-lg border border-line bg-raised px-2 py-1.5 sm:max-w-72",
        isDragging && "z-10 border-accent shadow-2xl",
        injured && "border-danger/40 opacity-80",
      )}
    >
      {editable ? (
        <button
          type="button"
          className="cursor-grab touch-none rounded p-0.5 text-muted hover:text-ink"
          aria-label={`Drag to reorder ${player.name}`}
          {...attributes}
          {...listeners}
        >
          <GripVertical className="size-4" />
        </button>
      ) : null}
      <span className="w-7 shrink-0 text-[11px] font-semibold uppercase text-muted">{ORDINAL[rank] ?? `${rank + 1}th`}</span>
      <span className="min-w-0 flex-1">
        <span className={cn("block truncate text-[13px] font-medium text-ink", injured && "line-through decoration-danger/70")}>
          {player.number}. {player.name}
        </span>
        <span className="mt-0.5 flex flex-wrap gap-1 empty:hidden">
          <AvailabilityPills player={player} team={team} />
        </span>
      </span>
      {editable ? (
        <span className="flex shrink-0">
          <button type="button" aria-label={`Move ${player.name} up the order`} disabled={rank === 0} onClick={() => onMove(-1)} className="rounded p-1 text-muted hover:text-ink disabled:opacity-30">
            <ArrowLeft className="size-3.5" />
          </button>
          <button type="button" aria-label={`Move ${player.name} down the order`} disabled={rank === count - 1} onClick={() => onMove(1)} className="rounded p-1 text-muted hover:text-ink disabled:opacity-30">
            <ArrowRight className="size-3.5" />
          </button>
        </span>
      ) : null}
    </li>
  );
}

function PositionRow({
  position,
  players,
  team,
  editable,
  onReorder,
}: {
  position: Position;
  players: Player[];
  team: TeamKey;
  editable: boolean;
  onReorder: (ids: string[]) => void;
}) {
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );
  const ids = players.map((p) => p.id);
  const onDragEnd = (e: DragEndEvent) => {
    if (!e.over || e.active.id === e.over.id) return;
    const from = ids.indexOf(String(e.active.id));
    const to = ids.indexOf(String(e.over.id));
    if (from >= 0 && to >= 0) onReorder(arrayMove(ids, from, to));
  };
  return (
    <div className="flex flex-col gap-2 border-b border-line px-4 py-3 last:border-b-0 sm:flex-row sm:items-start">
      <div className="w-12 shrink-0 pt-1.5">
        <PositionChip position={position} />
      </div>
      {players.length === 0 ? (
        <p className="pt-1.5 text-xs text-muted">No players at this position.</p>
      ) : (
        <DndContext id={`depth-${team}-${position}`} sensors={sensors} collisionDetection={closestCenter} onDragEnd={onDragEnd}>
          <SortableContext items={ids} strategy={rectSortingStrategy}>
            <ol className="flex min-w-0 flex-1 flex-wrap gap-2" aria-label={`${position} depth order`}>
              {players.map((p, i) => (
                <DepthChip
                  key={p.id}
                  player={p}
                  team={team}
                  rank={i}
                  count={players.length}
                  editable={editable}
                  onMove={(dir) => onReorder(arrayMove(ids, i, i + dir))}
                />
              ))}
            </ol>
          </SortableContext>
        </DndContext>
      )}
    </div>
  );
}

export default function DepthChartPage() {
  const { db, update, role, team: storeTeam, teamLock, toast } = useApp();
  const [localTeam, setLocalTeam] = useState<TeamKey>("U16");
  const [compare, setCompare] = useState(false);

  const team: TeamKey = storeTeam === "All" ? localTeam : storeTeam;
  const chart = db.depth[team];
  const byId = new Map(db.players.map((p) => [p.id, p]));
  const editable = can(role, "editDepthChart") && (!teamLock || teamLock === team);
  const canPublish = can(role, "publishDepthChart") && (!teamLock || teamLock === team);

  const xi = computeXI(db, team, chart.formation);
  const bench = computeBench(db, team, chart.formation, xi);
  const xiIds = xi.map((x) => x.player?.id).filter(Boolean) as string[];
  const cameIn = xiIds.filter((id) => !chart.lastXI.includes(id));
  const wentOut = chart.lastXI.filter((id) => !xiIds.includes(id));
  const squadCount = POSITIONS.reduce((n, pos) => n + chart.byPosition[pos].length, 0);
  const lockedOut = POSITIONS.flatMap((pos) => chart.byPosition[pos])
    .map((id) => byId.get(id))
    .filter((p): p is Player => !!p && p.status === "injured");

  const patch = (fn: (c: typeof chart) => typeof chart) => update((d) => ({ ...d, depth: { ...d.depth, [team]: fn(d.depth[team]) } }));
  const setFormation = (formation: Formation) => patch((c) => ({ ...c, formation }));
  const reorder = (pos: Position, ids: string[]) => patch((c) => ({ ...c, byPosition: { ...c.byPosition, [pos]: ids } }));
  const publish = () => {
    patch((c) => ({ ...c, publishedAt: isoIn(0) }));
    toast(`${team} depth chart published to staff.`);
  };

  return (
    <>
      <PageHeader
        title="Depth chart"
        subtitle={`${team} · ${squadCount} players · availability updates live from Medical and Performance`}
        actions={
          <>
            {storeTeam === "All" ? (
              <div>
                <label htmlFor="depth-team" className="sr-only">
                  Team
                </label>
                <Select id="depth-team" value={localTeam} onChange={(e) => setLocalTeam(e.target.value as TeamKey)} className="w-24">
                  {TEAMS.map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </Select>
              </div>
            ) : null}
            <label className="flex items-center gap-2 text-sm text-ink">
              <Switch checked={compare} onCheckedChange={setCompare} aria-label="Compare last XI" />
              Compare last XI
            </label>
            <Button onClick={publish} disabled={!canPublish} title={canPublish ? undefined : "Only the Head Coach of this team can publish"}>
              <Send /> Publish to staff
            </Button>
          </>
        }
      />

      {!editable ? (
        <div className="mb-4">
          <Notice tone="info">View only. The Head Coach of the team sets the order and publishes the depth chart.</Notice>
        </div>
      ) : null}

      <div className="grid gap-4 xl:grid-cols-[minmax(0,26rem)_minmax(0,1fr)]">
        <div className="space-y-4">
          <Card>
            <CardHeader>
              <div>
                <CardTitle>Starting XI</CardTitle>
                <CardDescription>{chart.publishedAt ? `Published ${fmtDateLong(chart.publishedAt)}` : "Draft, not yet published"}</CardDescription>
              </div>
              <div role="group" aria-label="Formation" className="flex rounded-lg border border-line p-0.5">
                {FORMATIONS.map((f) => (
                  <button
                    key={f}
                    type="button"
                    aria-pressed={chart.formation === f}
                    disabled={!editable && chart.formation !== f}
                    onClick={() => setFormation(f)}
                    className={cn(
                      "rounded-md px-2 py-1 text-xs font-semibold disabled:opacity-40",
                      chart.formation === f ? "bg-accent text-bg" : "text-muted hover:text-ink",
                    )}
                  >
                    {f}
                  </button>
                ))}
              </div>
            </CardHeader>
            <CardContent>
              <div
                data-tour="pitch"
                className="relative mx-auto aspect-[4/5] w-full max-w-md overflow-hidden rounded-lg border border-[#2f6b4f]"
                style={{ background: "repeating-linear-gradient(180deg, #17402f 0 12.5%, #1a4735 12.5% 25%)" }}
              >
                <div aria-hidden="true" className="pointer-events-none absolute inset-2 border border-white/25">
                  <div className="absolute inset-x-0 top-1/2 border-t border-white/25" />
                  <div className="absolute left-1/2 top-1/2 size-[22%] -translate-x-1/2 -translate-y-1/2 rounded-full border border-white/25" style={{ aspectRatio: "1" }} />
                  <div className="absolute left-1/2 top-0 h-[15%] w-[52%] -translate-x-1/2 border border-t-0 border-white/25" />
                  <div className="absolute left-1/2 top-0 h-[6%] w-[24%] -translate-x-1/2 border border-t-0 border-white/25" />
                  <div className="absolute bottom-0 left-1/2 h-[15%] w-[52%] -translate-x-1/2 border border-b-0 border-white/25" />
                  <div className="absolute bottom-0 left-1/2 h-[6%] w-[24%] -translate-x-1/2 border border-b-0 border-white/25" />
                </div>
                <ul aria-label={`Starting XI in a ${chart.formation}`}>
                  {xi.map(({ slot, player }) => {
                    const isNew = compare && !!player && cameIn.includes(player.id);
                    return (
                      <li
                        key={slot.id}
                        className="absolute flex w-24 -translate-x-1/2 -translate-y-1/2 flex-col items-center text-center"
                        style={{ left: `${slot.x}%`, top: `${slot.y}%` }}
                      >
                        <span
                          className={cn(
                            "flex size-9 items-center justify-center rounded-full border-2 border-white/80 font-display text-sm font-semibold text-white shadow-lg",
                            player ? LINE_BG[LINE_OF[player.position]] : "border-dashed bg-black/40",
                            isNew && "border-accent ring-2 ring-accent",
                          )}
                        >
                          {player ? player.number : "?"}
                        </span>
                        <span className="mt-0.5 max-w-full truncate rounded bg-black/55 px-1 text-[11px] font-medium leading-4 text-white">
                          {player ? player.lastName : "No fit player"}
                        </span>
                        <span className="flex flex-wrap justify-center gap-0.5 text-[10px] font-semibold leading-4 text-white/90">
                          <span className="rounded bg-black/40 px-1">{slot.label}</span>
                          {isNew ? <span className="rounded bg-accent px-1 text-bg">In</span> : null}
                          {player?.status === "capped" ? <span className="rounded bg-accent px-1 text-bg">Capped {player.minutesCap ?? 45} min</span> : null}
                          {player?.status === "modified" ? <span className="rounded bg-warning px-1 text-bg">Modified</span> : null}
                          {player?.playingUpTo === team ? <span className="rounded bg-info px-1 text-bg">Up</span> : null}
                        </span>
                      </li>
                    );
                  })}
                </ul>
              </div>

              {compare ? (
                <div className="mt-3 rounded-lg border border-line bg-raised p-3 text-sm">
                  <p className="flex items-center gap-1.5 font-medium text-ink">
                    <ArrowRightLeft className="size-4 text-accent-text" aria-hidden="true" />
                    {cameIn.length === 0 && wentOut.length === 0 ? "No changes from the last XI." : `${Math.max(cameIn.length, wentOut.length)} changes from the last XI`}
                  </p>
                  {cameIn.length ? (
                    <p className="mt-1 text-[13px] text-ink">
                      <span className="font-semibold text-success">In:</span> {cameIn.map((id) => byId.get(id)?.name).join(", ")}
                    </p>
                  ) : null}
                  {wentOut.length ? (
                    <p className="mt-0.5 text-[13px] text-ink">
                      <span className="font-semibold text-danger">Out:</span>{" "}
                      {wentOut
                        .map((id) => byId.get(id))
                        .filter((p): p is Player => !!p)
                        .map((p) => `${p.name}${p.status === "injured" ? " (injured)" : ""}`)
                        .join(", ")}
                    </p>
                  ) : null}
                </div>
              ) : null}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Bench</CardTitle>
              <CardDescription>{bench.length} of 7 substitutes</CardDescription>
            </CardHeader>
            {bench.length === 0 ? (
              <Empty>
                No fit substitutes available.{" "}
                <Link href="/health" className="font-medium text-accent-text hover:underline">
                  Check availability in Health and load
                </Link>
              </Empty>
            ) : (
              <ul className="divide-y divide-line">
                {bench.map((p) => (
                  <li key={p.id} className="flex flex-wrap items-center gap-2 px-4 py-2">
                    <PositionChip position={p.position} />
                    <span className="min-w-0 flex-1 truncate text-[13px] font-medium text-ink">
                      {p.number}. {p.name}
                    </span>
                    <AvailabilityPills player={p} team={team} />
                  </li>
                ))}
              </ul>
            )}
          </Card>

          {lockedOut.length ? (
            <Notice tone="danger" icon={<Lock className="text-danger" aria-hidden="true" />}>
              <p className="font-medium">Locked out by Medical</p>
              <p className="text-[13px] text-muted">{lockedOut.map((p) => `${p.name} (${p.position})`).join(", ")}. Injured players cannot be selected until they reach match ready.</p>
            </Notice>
          ) : null}
        </div>

        <Card className="self-start">
          <CardHeader>
            <div>
              <CardTitle>Depth by position</CardTitle>
              <CardDescription>
                {editable ? "Drag a player, or use the arrows, to change the order. The XI and bench update right away." : "Order set by the Head Coach."}
              </CardDescription>
            </div>
            <div className="flex flex-wrap gap-1.5">
              <Badge tone="danger">
                <Lock aria-hidden="true" /> Injured
              </Badge>
              <Badge tone="warning">Minutes capped</Badge>
              <Badge tone="info">Playing up</Badge>
            </div>
          </CardHeader>
          <div>
            {POSITIONS.map((pos) => (
              <PositionRow
                key={pos}
                position={pos}
                team={team}
                editable={editable}
                players={chart.byPosition[pos].map((id) => byId.get(id)).filter((p): p is Player => !!p)}
                onReorder={(ids) => reorder(pos, ids)}
              />
            ))}
          </div>
        </Card>
      </div>
    </>
  );
}
