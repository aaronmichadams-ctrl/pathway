"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { ArrowLeft, ArrowRight, Check, Columns3, Info, RefreshCw, Rows3, Send, UserPlus } from "lucide-react";
import { Avatar, Empty, Notice, NoAccess, PageHeader, PositionChip } from "@/components/common";
import { Badge, type Tone } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogFooter } from "@/components/ui/dialog";
import { Field, Textarea } from "@/components/ui/input";
import { PIPELINE_STAGES, type PipelineStage, type Prospect } from "@/data/types";
import { fmtDate, isoIn, relDay } from "@/lib/dates";
import { can } from "@/lib/permissions";
import { useApp } from "@/lib/store";
import { cn } from "@/lib/utils";

const STAGE_TONE: Record<PipelineStage, Tone> = { Watching: "neutral", "ID session invited": "info", Trial: "warning", Offer: "success" };

export default function PipelinePage() {
  const { db, update, role, persona, toast } = useApp();
  const [view, setView] = useState<"kanban" | "table">("kanban");
  const [openId, setOpenId] = useState<string | null>(null);
  const [note, setNote] = useState("");
  const clubName = useMemo(() => new Map(db.partnerClubs.map((c) => [c.id, c.name])), [db.partnerClubs]);

  if (!can(role, "viewPipeline")) return <NoAccess detail="The partner club pipeline is visible to the Academy Director and Scouts." />;

  const canNote = can(role, "addPipelineNote");
  const canTrial = can(role, "requestTrial");
  const selected = db.prospects.find((p) => p.id === openId) ?? null;

  const move = (p: Prospect, dir: 1 | -1) => {
    const next = PIPELINE_STAGES[PIPELINE_STAGES.indexOf(p.stage) + dir];
    if (!next) return;
    update((d) => ({ ...d, prospects: d.prospects.map((x) => (x.id === p.id ? { ...x, stage: next } : x)) }));
    toast(`${p.name} moved to ${next}.`);
  };

  const addNote = () => {
    if (!selected || !note.trim()) return;
    const isScout = role === "scout";
    update((d) => ({
      ...d,
      prospects: d.prospects.map((x) =>
        x.id === selected.id
          ? {
              ...x,
              notes: [...x.notes, { author: persona.name, role: persona.title, text: note.trim(), date: isoIn(0) }],
              ...(isScout ? { lastSeenBy: persona.name, lastSeen: isoIn(0) } : {}),
            }
          : x,
      ),
    }));
    setNote("");
    toast("Note added to the pipeline.");
  };

  const requestTrial = (id: string, name: string) => {
    update((d) => ({ ...d, reinforcements: d.reinforcements.map((r) => (r.id === id ? { ...r, trialRequested: true } : r)) }));
    toast(`Trial request sent to the partner club for ${name}.`);
  };

  const MoveButtons = ({ p }: { p: Prospect }) => {
    const i = PIPELINE_STAGES.indexOf(p.stage);
    return canNote ? (
      <span className="flex gap-1">
        <Button size="icon" variant="outline" className="size-7" aria-label={`Move ${p.name} back a stage`} disabled={i === 0} onClick={() => move(p, -1)}>
          <ArrowLeft />
        </Button>
        <Button size="icon" variant="outline" className="size-7" aria-label={`Move ${p.name} forward a stage`} disabled={i === PIPELINE_STAGES.length - 1} onClick={() => move(p, 1)}>
          <ArrowRight />
        </Button>
      </span>
    ) : null;
  };

  return (
    <div>
      <PageHeader title="Partner club pipeline" subtitle="U13 intake and reinforcements from partner clubs. All players shown are fictional and the clubs are placeholders." />

      <div className="mb-4">
        <Notice icon={<Info />}>Partner clubs share data with parent consent. Check MLS NEXT and ECNL rules before contacting players.</Notice>
      </div>

      <div className="mb-5 grid gap-3 lg:grid-cols-3">
        {db.partnerClubs.map((c) => (
          <Card key={c.id} className={cn(c.status === "placeholder" && "border-dashed")}>
            <CardContent className="flex items-center gap-3">
              <Avatar name={c.name.replace(/[[\]]/g, "")} size={36} />
              <div className="min-w-0 flex-1">
                <p className="truncate font-medium text-ink">{c.name}</p>
                {c.status === "synced" ? (
                  <p className="flex items-center gap-1 text-xs text-muted">
                    <RefreshCw className="size-3" aria-hidden="true" /> {c.players} players shared · synced {relDay(c.lastSync).toLowerCase()}
                  </p>
                ) : (
                  <p className="text-xs text-muted">Placeholder club. Connects once a data agreement is signed.</p>
                )}
              </div>
              {c.status === "synced" ? <Badge tone="success">Synced</Badge> : <Badge>Not connected</Badge>}
            </CardContent>
          </Card>
        ))}
      </div>

      <Card className="mb-5">
        <CardHeader>
          <div>
            <CardTitle>U13 intake board</CardTitle>
            <CardDescription>U11 and U12 partner-club players moving toward next season&apos;s U13 group.</CardDescription>
          </div>
          <div className="flex gap-1" role="group" aria-label="Board view">
            <Button size="sm" variant={view === "kanban" ? "secondary" : "ghost"} aria-pressed={view === "kanban"} onClick={() => setView("kanban")}>
              <Columns3 /> Kanban
            </Button>
            <Button size="sm" variant={view === "table" ? "secondary" : "ghost"} aria-pressed={view === "table"} onClick={() => setView("table")}>
              <Rows3 /> Table
            </Button>
          </div>
        </CardHeader>
        {view === "kanban" ? (
          <CardContent className="overflow-x-auto">
            <div className="grid min-w-[880px] grid-cols-4 gap-3">
              {PIPELINE_STAGES.map((stage) => {
                const list = db.prospects.filter((p) => p.stage === stage);
                return (
                  <section key={stage} aria-label={stage} className="rounded-lg border border-line bg-bg p-2">
                    <h3 className="mb-2 flex items-center justify-between px-1 text-[11px] font-semibold uppercase tracking-wider text-muted">
                      {stage} <span className="rounded-full bg-raised px-1.5 text-ink">{list.length}</span>
                    </h3>
                    <ul className="space-y-2">
                      {list.map((p) => (
                        <li key={p.id} className="rounded-lg border border-line bg-surface p-2.5">
                          <button type="button" onClick={() => setOpenId(p.id)} className="flex w-full items-center gap-2 text-left">
                            <Avatar name={p.name} size={26} />
                            <span className="min-w-0 flex-1">
                              <span className="block truncate text-sm font-medium text-ink hover:underline">{p.name}</span>
                              <span className="block truncate text-xs text-muted">
                                {clubName.get(p.clubId)} · {p.ageGroup} · Q{p.birthQuarter}
                              </span>
                            </span>
                            <PositionChip position={p.position} />
                          </button>
                          <div className="mt-2 flex items-center justify-between gap-2">
                            <span className="truncate text-[11px] text-muted">
                              Seen {fmtDate(p.lastSeen)} by {p.lastSeenBy}
                            </span>
                            <MoveButtons p={p} />
                          </div>
                        </li>
                      ))}
                      {list.length === 0 ? <li className="px-1 py-4 text-center text-xs text-muted">No players at this stage yet. Move a player here with the arrows on his card.</li> : null}
                    </ul>
                  </section>
                );
              })}
            </div>
          </CardContent>
        ) : (
          <div className="overflow-x-auto">
            <table className="tbl">
              <thead>
                <tr>
                  <th>Player</th>
                  <th>Club</th>
                  <th>Age group</th>
                  <th>Position</th>
                  <th>Birth quarter</th>
                  <th>Stage</th>
                  <th>Last seen by</th>
                  <th>Notes</th>
                  <th>
                    <span className="sr-only">Move</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {[...db.prospects]
                  .sort((a, b) => PIPELINE_STAGES.indexOf(b.stage) - PIPELINE_STAGES.indexOf(a.stage))
                  .map((p) => (
                    <tr key={p.id}>
                      <td>
                        <button type="button" onClick={() => setOpenId(p.id)} className="flex items-center gap-2 font-medium text-ink hover:underline">
                          <Avatar name={p.name} size={26} /> {p.name}
                        </button>
                      </td>
                      <td>{clubName.get(p.clubId)}</td>
                      <td>{p.ageGroup}</td>
                      <td>
                        <PositionChip position={p.position} />
                      </td>
                      <td>Q{p.birthQuarter}</td>
                      <td>
                        <Badge tone={STAGE_TONE[p.stage]}>{p.stage}</Badge>
                      </td>
                      <td className="whitespace-nowrap">
                        {p.lastSeenBy} <span className="text-xs text-muted">· {fmtDate(p.lastSeen)}</span>
                      </td>
                      <td className="tabular-nums">{p.notes.length}</td>
                      <td>
                        <MoveButtons p={p} />
                      </td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <Card>
        <CardHeader>
          <div>
            <CardTitle>Reinforcements</CardTitle>
            <CardDescription>Partner-club ECNL players matched to current gaps in the depth chart.</CardDescription>
          </div>
          {!canTrial ? <span className="text-xs text-muted">Trial requests are sent by the Academy Director.</span> : null}
        </CardHeader>
        <div className="overflow-x-auto">
          <table className="tbl">
            <thead>
              <tr>
                <th>Player</th>
                <th>Club</th>
                <th>Age group</th>
                <th>Position</th>
                <th>Matched gap</th>
                <th>Club note</th>
                <th>
                  <span className="sr-only">Actions</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {db.reinforcements.map((r) => (
                <tr key={r.id}>
                  <td>
                    <span className="flex items-center gap-2 font-medium text-ink">
                      <Avatar name={r.name} size={26} /> {r.name}
                    </span>
                  </td>
                  <td>{clubName.get(r.clubId)}</td>
                  <td>{r.ageGroup} ECNL</td>
                  <td>
                    <PositionChip position={r.position} />
                  </td>
                  <td>
                    <Badge tone="danger">{r.gapReason}</Badge>
                  </td>
                  <td className="min-w-56 text-muted">{r.note}</td>
                  <td className="text-right">
                    {r.trialRequested ? (
                      <Badge tone="teal">
                        <Check /> Trial requested
                      </Badge>
                    ) : (
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={!canTrial}
                        title={canTrial ? undefined : "Only the Academy Director can request a trial"}
                        onClick={() => requestTrial(r.id, r.name)}
                      >
                        <UserPlus /> Request trial
                      </Button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {db.reinforcements.length === 0 ? <Empty>
              No gaps in the depth chart right now.{" "}
              <Link href="/depth-chart" className="font-medium text-accent-text hover:underline">
                Open the depth chart
              </Link>
            </Empty> : null}
        </div>
      </Card>

      <Dialog
        open={!!selected}
        onOpenChange={(o) => {
          if (!o) {
            setOpenId(null);
            setNote("");
          }
        }}
      >
        {selected ? (
          <DialogContent title={selected.name} description={`${clubName.get(selected.clubId)} · ${selected.ageGroup} · fictional player`}>
            <div className="flex flex-wrap items-center gap-2">
              <PositionChip position={selected.position} />
              <Badge tone={STAGE_TONE[selected.stage]}>{selected.stage}</Badge>
              <Badge>Birth quarter Q{selected.birthQuarter}</Badge>
            </div>
            <p className="mt-3 text-sm text-muted">
              Last seen by <span className="text-ink">{selected.lastSeenBy}</span> on {fmtDate(selected.lastSeen)} ({relDay(selected.lastSeen).toLowerCase()})
            </p>
            <h3 className="mb-1.5 mt-4 text-[11px] font-semibold uppercase tracking-wider text-muted">Notes</h3>
            <ul className="space-y-2">
              {selected.notes.map((n, i) => (
                <li key={i} className="rounded-lg border border-line bg-raised px-3 py-2">
                  <p className="text-sm text-ink">{n.text}</p>
                  <p className="mt-1 text-xs text-muted">
                    {n.author} · {n.role} · {fmtDate(n.date)}
                  </p>
                </li>
              ))}
            </ul>
            {canNote ? (
              <Field label="Add note" htmlFor="prospect-note" className="mt-4">
                <Textarea id="prospect-note" value={note} onChange={(e) => setNote(e.target.value)} placeholder="What did you see? Opposition level, position played, next step." />
              </Field>
            ) : null}
            <DialogFooter>
              <Button variant="outline" onClick={() => setOpenId(null)}>
                Close
              </Button>
              {canNote ? (
                <Button onClick={addNote} disabled={!note.trim()}>
                  <Send /> Add note
                </Button>
              ) : null}
            </DialogFooter>
          </DialogContent>
        ) : null}
      </Dialog>
    </div>
  );
}
