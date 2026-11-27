"use client";

import { StaffLoggingCoverage } from "@/components/dashboard/StaffLoggingCoverage";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useState } from "react";
import { CheckCircle2, Film, Plus, ShieldAlert } from "lucide-react";
import { Avatar, CornerTag, Empty, NoAccess, Notice, PageHeader, PositionChip, StatusPill } from "@/components/common";
import { Badge, type Tone } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogFooter } from "@/components/ui/dialog";
import { Field, Select, Textarea } from "@/components/ui/input";
import type { Corner, Player, RoleKey, Staff, TrainingItem } from "@/data/types";
import { allowedCorners, can, ROLE_BY_KEY } from "@/lib/permissions";
import { useApp } from "@/lib/store";
import { principleFor } from "@/data/principles";
import { PrincipleChip } from "@/components/methodology/PrincipleChip";

const PRIORITY_RANK = { high: 0, medium: 1, low: 2 } as const;
const PRIORITY_TONE: Record<TrainingItem["priority"], Tone> = { high: "danger", medium: "warning", low: "neutral" };
const cap = (s: string) => s[0].toUpperCase() + s.slice(1);

interface RoleCard {
  role: RoleKey;
  label: string;
  staff?: Staff;
}

function staffCards(player: Player, staff: Staff[], items: TrainingItem[], needsSupport: boolean): RoleCard[] {
  const real = staff.filter((s) => !s.sample);
  const perf = real.filter((s) => s.role === "performance");
  const trainers = real.filter((s) => s.group === "Medical" && s.id !== "s-willimon");
  const hasRole = (r: RoleKey) => items.some((i) => i.role === r);
  const cards: RoleCard[] = [
    { role: "headCoach", label: "Head Coach", staff: real.find((s) => s.role === "headCoach" && s.team === player.team) },
    { role: "assistantCoach", label: "Assistant Coach", staff: real.find((s) => s.role === "assistantCoach" && s.team === player.team) },
  ];
  if (player.position === "GK") cards.push({ role: "gkCoach", label: "Goalkeeper Coach", staff: staff.find((s) => s.id === "s-schultze") });
  cards.push({ role: "performance", label: "Performance Coach", staff: perf[player.number % Math.max(1, perf.length)] });
  if (player.idpAssigned || hasRole("idp")) cards.push({ role: "idp", label: "IDP Coach", staff: staff.find((s) => s.role === "idp") });
  cards.push({ role: "director", label: "Academy Director", staff: staff.find((s) => s.role === "director") });
  if (player.status !== "available" || hasRole("medical"))
    cards.push({ role: "medical", label: "Medical", staff: trainers[player.number % Math.max(1, trainers.length)] });
  if (needsSupport || hasRole("education")) cards.push({ role: "education", label: "Welfare and Education", staff: staff.find((s) => s.id === "s-lathan") });
  // When someone in the department has raised an item, the card is headed by that person,
  // so the name on the card always matches the note inside it.
  return cards.map((c) => {
    const authorId = items.find((i) => i.role === c.role)?.raisedById;
    const author = authorId ? staff.find((x) => x.id === authorId) : undefined;
    return author ? { ...c, staff: author } : c;
  });
}

export default function StaffBoardPage() {
  const { db, update, role, persona, visiblePlayers, toast } = useApp();
  const param = useSearchParams().get("player");
  const [picked, setPicked] = useState<string | null>(null);
  const [open, setOpen] = useState(false);

  const wanted = picked ?? param ?? db.demoPlayerId;
  const player = visiblePlayers.find((p) => p.id === wanted) ?? visiblePlayers[0];

  if (!player) {
    return (
      <>
        <PageHeader title="Staff board" subtitle="What every department needs from each player this week" />
        <NoAccess title="No players in view" detail="This role has no players for the selected team. Change the team or the View as role in the top bar." />
      </>
    );
  }

  const items = db.trainingItems.filter((i) => i.playerId === player.id);
  const constraints = items.filter((i) => i.constraint);
  const priorities = items.filter((i) => !i.constraint).sort((a, b) => PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority]);
  const approved = db.approvedWeeklyLists.includes(player.id);
  const needsSupport = db.academics.find((a) => a.playerId === player.id)?.status === "needsSupport";
  const cards = staffCards(player, db.staff, items, needsSupport);
  const clips = db.clips.filter((c) => c.playerIds.includes(player.id));

  const corners = allowedCorners(role);
  const canApprove = can(role, "approveTrainingList");
  const gkOnlyBlocked = role === "gkCoach" && player.position !== "GK";
  const canAdd = can(role, "addTrainingItem") && corners.length > 0 && !gkOnlyBlocked;
  const canFlagLimit = can(role, "setLoadLimits") || role === "medical";
  const addHint = gkOnlyBlocked
    ? "The Goalkeeper Coach adds items for goalkeepers only."
    : !canAdd
      ? `${ROLE_BY_KEY[role].label} can view this board but cannot add items.`
      : `Adding as ${persona.name}. Corners: ${corners.join(", ")}.`;

  const setApproved = (value: boolean) => {
    update((d) => ({
      ...d,
      approvedWeeklyLists: value ? [...d.approvedWeeklyLists.filter((id) => id !== player.id), player.id] : d.approvedWeeklyLists.filter((id) => id !== player.id),
      trainingItems: d.trainingItems.map((i) => (i.playerId === player.id ? { ...i, approved: value } : i)),
    }));
    toast(value ? `Weekly training list approved for ${player.name}.` : `Approval removed for ${player.name}.`, value ? "success" : "info");
  };

  const addItem = (form: FormData) => {
    const note = String(form.get("note") ?? "").trim();
    if (!note) return;
    const item: TrainingItem = {
      id: `ti-${player.id}-new-${Date.now()}`,
      playerId: player.id,
      raisedById: persona.staffId ?? "",
      raisedByName: persona.name,
      role,
      corner: String(form.get("corner")) as Corner,
      priority: String(form.get("priority")) as TrainingItem["priority"],
      note,
      clipId: String(form.get("clip") ?? "") || undefined,
      constraint: canFlagLimit && form.get("constraint") === "on",
      approved: false,
    };
    const chosen = String(form.get("principle") ?? "auto");
    if (!item.constraint) item.principleId = chosen === "auto" ? principleFor(note) : chosen || undefined;
    update((d) => ({
      ...d,
      trainingItems: [...d.trainingItems, item],
      // A new item reopens the list for the Head Coach.
      approvedWeeklyLists: d.approvedWeeklyLists.filter((id) => id !== player.id),
    }));
    setOpen(false);
    toast(item.constraint ? "Load limit added. It overrides training items." : "Item added to this week's list.");
  };

  const itemRow = (i: TrainingItem, limited: boolean) => {
    const clip = i.clipId ? db.clips.find((c) => c.id === i.clipId) : undefined;
    return (
      <li key={i.id} className="flex flex-wrap items-start gap-x-3 gap-y-1.5 px-4 py-3">
        <Badge tone={PRIORITY_TONE[i.priority]} className="mt-0.5">
          {cap(i.priority)} priority
        </Badge>
        <div className="min-w-0 flex-1 basis-64">
          <p className="text-sm text-ink">{i.note}</p>
          <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted">
            <span>
              Raised by <span className="text-ink">{i.raisedByName}</span> · {ROLE_BY_KEY[i.role].label}
            </span>
            {clip ? (
              <span className="inline-flex items-center gap-1">
                <Film className="size-3" aria-hidden="true" /> {clip.title} ({clip.source})
              </span>
            ) : null}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          <CornerTag corner={i.corner} />
          <PrincipleChip principleId={i.principleId} />
          {limited ? (
            <Badge tone="warning">
              <ShieldAlert aria-hidden="true" /> Limited by constraint
            </Badge>
          ) : null}
        </div>
      </li>
    );
  };

  return (
    <>
      <PageHeader
        title="Staff board"
        subtitle="What every department needs from each player this week"
        actions={
          <div className="flex items-center gap-2">
            <label htmlFor="board-player" className="text-xs font-semibold uppercase tracking-wider text-muted">
              Player
            </label>
            <Select id="board-player" value={player.id} onChange={(e) => setPicked(e.target.value)} className="w-56">
              {visiblePlayers.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} · {p.team} {p.position}
                </option>
              ))}
            </Select>
          </div>
        }
      />

      <Card className="mb-4">
        <CardContent className="flex flex-wrap items-center gap-3">
          <Avatar name={player.name} size={44} />
          <div className="min-w-0 flex-1">
            <Link href={`/players/${player.id}`} className="font-display text-lg font-semibold text-ink hover:underline">
              {player.name}
            </Link>
            <p className="text-xs text-muted">
              {player.team} · #{player.number} · {player.foot} foot · Fictional player for demo purposes
            </p>
          </div>
          <PositionChip position={player.position} />
          <StatusPill player={player} />
          {player.growthPhase ? <Badge tone="info">Growth phase</Badge> : null}
          {player.playingUpTo ? <Badge tone="info">Playing up with {player.playingUpTo}</Badge> : null}
        </CardContent>
      </Card>

      <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)]">
        <section aria-label="Staff on this player" className="grid content-start gap-3 sm:grid-cols-2">
          {cards.map((c) => {
            const own = items.filter((i) => i.role === c.role);
            return (
              <Card key={c.role}>
                <CardHeader className="py-2.5">
                  <div className="min-w-0">
                    <CardDescription className="text-[11px] font-semibold uppercase tracking-wider">{c.label}</CardDescription>
                    <CardTitle className="truncate text-sm">{c.staff?.name ?? "Unassigned"}</CardTitle>
                  </div>
                  {c.staff?.sample ? <Badge tone="neutral">Sample staff</Badge> : null}
                </CardHeader>
                <CardContent className="py-3">
                  {own.length === 0 ? (
                    <p className="text-xs text-muted">Nothing raised this week.</p>
                  ) : (
                    <ul className="space-y-2">
                      {own.map((i) => (
                        <li key={i.id} className="text-[13px] leading-snug text-ink">
                          <span className="mr-1.5 inline-flex gap-1 align-middle">
                            {i.constraint ? <Badge tone="danger">Load limit</Badge> : <CornerTag corner={i.corner} />}
                            <PrincipleChip principleId={i.principleId} />
                          </span>
                          {i.note}
                          {i.raisedById !== c.staff?.id ? <span className="text-muted"> ({i.raisedByName})</span> : null}
                        </li>
                      ))}
                    </ul>
                  )}
                </CardContent>
              </Card>
            );
          })}
        </section>

        <Card data-tour="weekly-list" className="self-start">
          <CardHeader>
            <div>
              <CardTitle>What needs training this week</CardTitle>
              <CardDescription>Combined priorities from all staff. Load limits override training items.</CardDescription>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {approved ? (
                <Badge tone="success">
                  <CheckCircle2 aria-hidden="true" /> Approved by Head Coach
                </Badge>
              ) : (
                <Badge tone="warning">Awaiting Head Coach approval</Badge>
              )}
              <Button size="sm" variant="secondary" disabled={!canAdd} title={addHint} onClick={() => setOpen(true)}>
                <Plus /> Add item
              </Button>
            </div>
          </CardHeader>

          {constraints.length > 0 ? (
            <div className="space-y-2 border-b border-line p-4">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-danger">Constraints from Performance and Medical</p>
              {constraints.map((c) => (
                <Notice key={c.id} tone="danger" icon={<ShieldAlert className="text-danger" aria-hidden="true" />}>
                  <p className="font-medium">{c.note}</p>
                  <p className="mt-0.5 text-xs text-muted">
                    Set by {c.raisedByName} · {ROLE_BY_KEY[c.role].label}. Overrides the items below.
                  </p>
                </Notice>
              ))}
            </div>
          ) : null}

          {priorities.length === 0 ? (
            <Empty>No training items raised for this player yet.</Empty>
          ) : (
            <ol className="divide-y divide-line">{priorities.map((i) => itemRow(i, constraints.length > 0 && i.corner === "physical"))}</ol>
          )}

          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line px-4 py-3">
            <p className="text-xs text-muted">{canAdd ? addHint : `${addHint} ${canApprove ? "" : "Only the Head Coach approves the final list."}`}</p>
            {canApprove ? (
              approved ? (
                <Button size="sm" variant="outline" onClick={() => setApproved(false)}>
                  Reopen list
                </Button>
              ) : (
                <Button size="sm" variant="teal" onClick={() => setApproved(true)} disabled={items.length === 0}>
                  <CheckCircle2 /> Approve final list
                </Button>
              )
            ) : null}
          </div>
        </Card>
      </div>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent title="Add item" description={`For ${player.name}. It joins this week's list with your name on it.`}>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              addItem(new FormData(e.currentTarget));
            }}
            className="space-y-3"
          >
            <Field label="Role" htmlFor="ti-role">
              <Select id="ti-role" value={role} disabled onChange={() => undefined}>
                <option value={role}>
                  {ROLE_BY_KEY[role].label} ({persona.name})
                </option>
              </Select>
            </Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Corner" htmlFor="ti-corner">
                <Select id="ti-corner" name="corner" defaultValue={corners[0]}>
                  {corners.map((c) => (
                    <option key={c} value={c}>
                      {cap(c)}
                    </option>
                  ))}
                </Select>
              </Field>
              <Field label="Priority" htmlFor="ti-priority">
                <Select id="ti-priority" name="priority" defaultValue="medium">
                  <option value="high">High</option>
                  <option value="medium">Medium</option>
                  <option value="low">Low</option>
                </Select>
              </Field>
            </div>
            <Field label="Note" htmlFor="ti-note">
              <Textarea id="ti-note" name="note" required placeholder="What should he work on this week, and when?" />
            </Field>
            <Field label="Methodology principle" htmlFor="ti-principle">
              <Select id="ti-principle" name="principle" defaultValue="auto">
                <option value="auto">Match from the note</option>
                <option value="">None</option>
                {db.principles.map((pr) => (
                  <option key={pr.id} value={pr.id}>
                    {pr.name}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Linked film (optional)" htmlFor="ti-clip">
              <Select id="ti-clip" name="clip" defaultValue="">
                <option value="">No clip</option>
                {clips.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.title} ({c.source})
                  </option>
                ))}
              </Select>
            </Field>
            {canFlagLimit ? (
              <label className="flex items-start gap-2 text-sm text-ink">
                <input type="checkbox" name="constraint" className="mt-0.5 size-4 accent-[#ff7a3d]" />
                <span>
                  Set as a load limit
                  <span className="block text-xs text-muted">Limits show as constraints and override training items.</span>
                </span>
              </label>
            ) : null}
            <DialogFooter>
              <Button variant="outline" onClick={() => setOpen(false)}>
                Cancel
              </Button>
              <Button type="submit">Add item</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
      <StaffLoggingCoverage />
    </>
  );
}
