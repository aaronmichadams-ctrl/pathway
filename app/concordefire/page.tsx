"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { ArrowDown, ArrowUp, CalendarDays, ClipboardPaste, Clock, Download, ExternalLink, Lock, MapPin, Pencil, Plus, Trash2, UserX } from "lucide-react";
import { LEAGUE, OUR_RESULTS, STANDINGS } from "@/data/concorde-league";
import { FORMATIONS, POSITIONS, type Formation, type Position } from "@/data/types";
import {
  AVAILABILITY_LABEL, clearState, depthFor, EMPTY_STATE, FIXTURE_TYPES, fmtTime, loadState, parseRoster, saveState, slotsOf, TEAM_NAME,
  type Fixture, type FixtureType, type Mark, type TeamNote, type TeamPlayer, type TeamState,
} from "@/lib/concorde";
import { daysFromToday, fmtDate, isoIn, relDay } from "@/lib/dates";
import { FORMATION_SLOTS, ORDINAL } from "@/lib/depth";
import { useApp } from "@/lib/store";
import { cn, downloadFile } from "@/lib/utils";
import { Empty, Notice, PositionChip } from "@/components/common";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Field, Input, Select, Textarea } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

const fullName = (p: TeamPlayer) => `${p.first} ${p.last}`;

/* ---------------- League table ---------------- */

function LeagueTable() {
  const played = OUR_RESULTS.filter((r) => r.gf !== null);
  return (
    <div className="space-y-4">
      <Card>
        <CardHeader>
          <div>
            <CardTitle>{LEAGUE.division}</CardTitle>
            <CardDescription>
              {LEAGUE.name}. Snapshot from GotSport on {fmtDate(LEAGUE.snapshotDate, { month: "long", day: "numeric", year: "numeric" })}.
            </CardDescription>
          </div>
          <Button asChild variant="outline" size="sm">
            <a href={LEAGUE.sourceUrl} target="_blank" rel="noreferrer">
              Live table on GotSport <ExternalLink />
            </a>
          </Button>
        </CardHeader>
        <div className="overflow-x-auto">
          <table className="tbl">
            <thead>
              <tr>
                <th>#</th>
                <th>Team</th>
                <th>MP</th>
                <th>W</th>
                <th>L</th>
                <th>D</th>
                <th>GF</th>
                <th>GA</th>
                <th>GD</th>
                <th>Pts</th>
              </tr>
            </thead>
            <tbody>
              {STANDINGS.map((r) => {
                const us = r.team === LEAGUE.ourTeam;
                return (
                  <tr key={r.team} className={us ? "bg-accent/10" : undefined}>
                    <td className="font-display font-semibold">{r.rank}</td>
                    <td className={cn("min-w-56", us && "font-semibold text-ink")}>
                      {r.team} {us ? <Badge tone="accent" className="ml-1">Your team</Badge> : null}
                    </td>
                    <td>{r.mp}</td>
                    <td>{r.w}</td>
                    <td>{r.l}</td>
                    <td>{r.d}</td>
                    <td>{r.gf}</td>
                    <td>{r.ga}</td>
                    <td>{r.gd > 0 ? `+${r.gd}` : r.gd}</td>
                    <td className="font-display text-base font-semibold">{r.pts}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Card>

      <Card>
        <CardHeader>
          <div>
            <CardTitle>West Elite results</CardTitle>
            <CardDescription>
              {played.length} played. Scores are shown from your side. Dates and upcoming fixtures are on GotSport.
            </CardDescription>
          </div>
        </CardHeader>
        <div className="overflow-x-auto">
          <table className="tbl">
            <thead>
              <tr>
                <th>Opponent</th>
                <th>Score</th>
                <th>Result</th>
              </tr>
            </thead>
            <tbody>
              {OUR_RESULTS.map((r) => {
                const done = r.gf !== null && r.ga !== null;
                const res = !done ? "Not played" : r.gf! > r.ga! ? "Win" : r.gf! < r.ga! ? "Loss" : "Draw";
                return (
                  <tr key={r.opponent}>
                    <td className="min-w-56">{r.opponent}</td>
                    <td className="font-display font-semibold">{done ? `${r.gf} to ${r.ga}` : "To play"}</td>
                    <td>
                      <Badge tone={res === "Win" ? "success" : res === "Loss" ? "danger" : res === "Draw" ? "warning" : "neutral"}>{res}</Badge>
                    </td>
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

/* ---------------- Roster setup ---------------- */

function RosterSetup({ onLoad }: { onLoad: (players: TeamPlayer[]) => void }) {
  const [text, setText] = useState("");
  const parsed = useMemo(() => parseRoster(text), [text]);
  return (
    <Card>
      <CardHeader>
        <div>
          <CardTitle>Add your roster</CardTitle>
          <CardDescription>Paste it straight from your notes. One player per line.</CardDescription>
        </div>
      </CardHeader>
      <CardContent className="space-y-3">
        <Notice tone="teal" icon={<Lock />}>
          Player names stay in this browser. They are not uploaded, not saved to a server and not part of the public demo. Use the same browser to see them again.
        </Notice>
        <Field label="Roster" htmlFor="cf-roster">
          <Textarea
            id="cf-roster"
            value={text}
            onChange={(e) => setText(e.target.value)}
            rows={10}
            className="font-mono text-[13px]"
            placeholder={"Last    First-14(LB/LW)\nLast    First-10(CDM/CM)\nLast    First-8(U16)"}
          />
        </Field>
        <p className="text-xs text-muted">
          Format: last name, first name, a dash, the shirt number, then positions in brackets separated by slashes. Use an age group in the brackets, for example (U16), for a
          call-up.
        </p>
        {text.trim() ? (
          <p className="text-sm text-ink">
            {parsed.players.length} players recognised
            {parsed.skipped.length ? `, ${parsed.skipped.length} lines skipped (${parsed.skipped.slice(0, 2).join("; ")}${parsed.skipped.length > 2 ? "..." : ""})` : ""}.
          </p>
        ) : null}
        <Button disabled={parsed.players.length === 0} onClick={() => onLoad(parsed.players)}>
          <ClipboardPaste /> Load {parsed.players.length || ""} players
        </Button>
      </CardContent>
    </Card>
  );
}

/* ---------------- Roster table ---------------- */

function RosterTab({ state, set }: { state: TeamState; set: (fn: (s: TeamState) => TeamState) => void }) {
  const [draft, setDraft] = useState({ first: "", last: "", number: "", positions: "" });
  const patch = (id: string, p: Partial<TeamPlayer>) => set((s) => ({ ...s, players: s.players.map((x) => (x.id === id ? { ...x, ...p } : x)) }));
  const sessions = state.sessions.length;
  return (
    <Card>
      <CardHeader>
        <div>
          <CardTitle>Roster</CardTitle>
          <CardDescription>
            {state.players.length} players, {state.players.filter((p) => p.status === "out").length} unavailable
          </CardDescription>
        </div>
      </CardHeader>
      <div className="overflow-x-auto">
        <table className="tbl">
          <thead>
            <tr>
              <th>#</th>
              <th>Player</th>
              <th>Positions</th>
              <th>Availability</th>
              <th>Attendance</th>
              <th>
                <span className="sr-only">Remove</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {state.players.map((p) => {
              const missed = state.sessions.filter((d) => ["excused", "unexcused"].includes(state.attendance[d]?.[p.id] ?? "")).length;
              return (
                <tr key={p.id}>
                  <td className="font-display font-semibold">{p.number}</td>
                  <td className="min-w-40 font-medium text-ink">
                    {fullName(p)} {p.ageGroup ? <Badge tone="info" className="ml-1">Playing up from {p.ageGroup}</Badge> : null}
                  </td>
                  <td>
                    <div className="flex min-w-44 flex-wrap items-center gap-1">
                      {slotsOf(p).length ? (
                        p.positions.map((pos, i) => {
                          const slot = slotsOf({ ...p, positions: [pos] })[0];
                          return slot ? <PositionChip key={pos + i} position={slot} className={i === 0 ? undefined : "opacity-70"} /> : <Badge key={pos + i}>{pos}</Badge>;
                        })
                      ) : (
                        <span className="text-xs text-muted">Not set</span>
                      )}
                      <label className="sr-only" htmlFor={`pos-${p.id}`}>
                        Positions for {fullName(p)}
                      </label>
                      <input
                        id={`pos-${p.id}`}
                        defaultValue={p.positions.join("/")}
                        onBlur={(e) => patch(p.id, { positions: e.target.value.split(/[\/,\s]+/).map((t) => t.trim().toUpperCase()).filter(Boolean) })}
                        placeholder="CM/CAM"
                        className="h-7 w-24 rounded-md border border-line bg-bg px-1.5 text-xs text-ink"
                      />
                    </div>
                  </td>
                  <td>
                    <label className="sr-only" htmlFor={`av-${p.id}`}>
                      Availability for {fullName(p)}
                    </label>
                    <select
                      id={`av-${p.id}`}
                      value={p.status}
                      onChange={(e) => patch(p.id, { status: e.target.value as TeamPlayer["status"] })}
                      className="h-7 rounded-md border border-line bg-bg px-1.5 text-xs text-ink"
                    >
                      <option value="available">{AVAILABILITY_LABEL.available}</option>
                      <option value="out">{AVAILABILITY_LABEL.out}</option>
                    </select>
                  </td>
                  <td className="whitespace-nowrap text-muted">{sessions ? `${sessions - missed} of ${sessions}` : "No sessions yet"}</td>
                  <td>
                    <button
                      type="button"
                      aria-label={`Remove ${fullName(p)}`}
                      className="rounded-md p-1 text-muted hover:bg-raised hover:text-danger"
                      onClick={() => set((s) => ({ ...s, players: s.players.filter((x) => x.id !== p.id) }))}
                    >
                      <Trash2 className="size-4" />
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <CardContent className="border-t border-line">
        <form
          className="grid grid-cols-2 gap-2 sm:grid-cols-5"
          onSubmit={(e) => {
            e.preventDefault();
            if (!draft.first.trim()) return;
            set((s) => ({
              ...s,
              players: [
                ...s.players,
                {
                  id: `cf-${Date.now().toString(36)}`,
                  first: draft.first.trim(),
                  last: draft.last.trim(),
                  number: draft.number.trim(),
                  positions: draft.positions.split(/[\/,\s]+/).map((t) => t.trim().toUpperCase()).filter(Boolean),
                  status: "available",
                },
              ],
            }));
            setDraft({ first: "", last: "", number: "", positions: "" });
          }}
        >
          <Field label="First name" htmlFor="cf-first">
            <Input id="cf-first" value={draft.first} onChange={(e) => setDraft({ ...draft, first: e.target.value })} />
          </Field>
          <Field label="Last name" htmlFor="cf-last">
            <Input id="cf-last" value={draft.last} onChange={(e) => setDraft({ ...draft, last: e.target.value })} />
          </Field>
          <Field label="Number" htmlFor="cf-num">
            <Input id="cf-num" inputMode="numeric" value={draft.number} onChange={(e) => setDraft({ ...draft, number: e.target.value })} />
          </Field>
          <Field label="Positions" htmlFor="cf-pos">
            <Input id="cf-pos" placeholder="CB/RB" value={draft.positions} onChange={(e) => setDraft({ ...draft, positions: e.target.value })} />
          </Field>
          <div className="col-span-2 flex items-end sm:col-span-1">
            <Button type="submit" variant="secondary" className="w-full">
              <Plus /> Add player
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}

/* ---------------- Depth chart ---------------- */

function computeXI(state: TeamState) {
  const used = new Set<string>();
  return FORMATION_SLOTS[state.formation].map((slot) => {
    let pick: TeamPlayer | undefined;
    for (const pos of slot.from) {
      pick = depthFor(state, pos).find((p) => p.status === "available" && !used.has(p.id));
      if (pick) break;
    }
    if (pick) used.add(pick.id);
    return { slot, player: pick, natural: pick ? slotsOf(pick).includes(slot.from[0]) : false };
  });
}

function DepthTab({ state, set }: { state: TeamState; set: (fn: (s: TeamState) => TeamState) => void }) {
  const xi = computeXI(state);
  const inXI = new Set(xi.map((x) => x.player?.id));
  const bench = state.players.filter((p) => p.status === "available" && !inXI.has(p.id));
  const out = state.players.filter((p) => p.status === "out");
  const move = (pos: Position, id: string, dir: -1 | 1) =>
    set((s) => {
      const order = depthFor(s, pos).map((p) => p.id);
      const i = order.indexOf(id);
      const j = i + dir;
      if (i < 0 || j < 0 || j >= order.length) return s;
      [order[i], order[j]] = [order[j], order[i]];
      return { ...s, depth: { ...s.depth, [pos]: order } };
    });
  const empty = xi.filter((x) => !x.player).length;

  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(0,420px)_minmax(0,1fr)]">
      <div className="space-y-4">
        <Card>
          <CardHeader>
            <div>
              <CardTitle>Starting XI</CardTitle>
              <CardDescription>Filled from the depth order. Unavailable players are skipped.</CardDescription>
            </div>
            <div role="group" aria-label="Formation" className="flex rounded-lg border border-line p-0.5">
              {FORMATIONS.map((f) => (
                <button
                  key={f}
                  type="button"
                  aria-pressed={state.formation === f}
                  onClick={() => set((s) => ({ ...s, formation: f as Formation }))}
                  className={cn("rounded-md px-2 py-1 text-xs font-semibold", state.formation === f ? "bg-accent text-bg" : "text-muted hover:text-ink")}
                >
                  {f}
                </button>
              ))}
            </div>
          </CardHeader>
          <CardContent>
            <div
              className="relative mx-auto aspect-[4/5] w-full max-w-md overflow-hidden rounded-lg border border-[#2f6b4f]"
              style={{ background: "repeating-linear-gradient(180deg,#1d4d38 0 12.5%,#1a4532 12.5% 25%)" }}
            >
              <div aria-hidden="true" className="absolute inset-x-[2%] top-1/2 h-px bg-white/25" />
              <div aria-hidden="true" className="absolute left-1/2 top-1/2 size-[22%] -translate-x-1/2 -translate-y-1/2 rounded-full border border-white/25" />
              <div aria-hidden="true" className="absolute inset-x-[26%] top-0 h-[14%] border border-t-0 border-white/25" />
              <div aria-hidden="true" className="absolute inset-x-[26%] bottom-0 h-[14%] border border-b-0 border-white/25" />
              <ul>
                {xi.map(({ slot, player, natural }) => (
                  <li key={slot.id} className="absolute flex w-20 -translate-x-1/2 -translate-y-1/2 flex-col items-center text-center" style={{ left: `${slot.x}%`, top: `${slot.y}%` }}>
                    <span
                      className={cn(
                        "flex size-9 items-center justify-center rounded-full border-2 font-display text-sm font-bold",
                        player ? "border-white/80 bg-[#152030] text-ink" : "border-dashed border-white/50 text-white/70",
                      )}
                    >
                      {player ? player.number : "?"}
                    </span>
                    <span className="mt-0.5 max-w-full truncate rounded bg-[#0E1621]/85 px-1 text-[11px] font-medium text-ink">{player ? player.last : "Open"}</span>
                    <span className="rounded bg-[#0E1621]/85 px-1 text-[10px] text-ink/80">
                      {slot.label}
                      {player && !natural ? " (cover)" : ""}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
            {empty ? <p className="mt-2 text-xs text-warning">{empty} positions have nobody available. Add positions to players on the Roster tab.</p> : null}
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Bench</CardTitle>
            <CardDescription>{bench.length} available</CardDescription>
          </CardHeader>
          {bench.length === 0 ? (
            <Empty>Everyone available is in the XI.</Empty>
          ) : (
            <ul className="divide-y divide-line">
              {bench.map((p) => (
                <li key={p.id} className="flex items-center gap-2 px-4 py-2 text-sm">
                  <span className="w-7 font-display font-semibold">{p.number}</span>
                  <span className="min-w-0 flex-1 truncate">{fullName(p)}</span>
                  <span className="text-xs text-muted">{p.positions.join(" / ") || (p.ageGroup ? `${p.ageGroup} call-up` : "")}</span>
                </li>
              ))}
            </ul>
          )}
          {out.length ? (
            <p className="flex items-start gap-2 border-t border-line px-4 py-2.5 text-xs text-muted">
              <UserX className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
              Unavailable: {out.map(fullName).join(", ")}
            </p>
          ) : null}
        </Card>
      </div>

      <Card>
        <CardHeader>
          <div>
            <CardTitle>Depth by position</CardTitle>
            <CardDescription>Use the arrows to set first, second and third choice. A player appears under every position they can play.</CardDescription>
          </div>
        </CardHeader>
        <div className="divide-y divide-line">
          {POSITIONS.map((pos) => {
            const list = depthFor(state, pos);
            return (
              <div key={pos} className="flex gap-3 px-4 py-3">
                <PositionChip position={pos} className="mt-1 h-6" />
                {list.length === 0 ? (
                  <p className="py-1 text-sm text-muted">Nobody listed at {pos} yet.</p>
                ) : (
                  <ol className="min-w-0 flex-1 space-y-1.5">
                    {list.map((p, i) => (
                      <li key={p.id} className={cn("flex items-center gap-2 rounded-lg border border-line bg-raised px-2.5 py-1.5", p.status === "out" && "opacity-60")}>
                        <span className="w-8 text-[11px] font-semibold uppercase text-muted">{ORDINAL[i] ?? `${i + 1}th`}</span>
                        <span className={cn("min-w-0 flex-1 truncate text-sm", p.status === "out" && "line-through")}>
                          {p.number}. {fullName(p)}
                        </span>
                        {p.status === "out" ? <Badge tone="danger">Unavailable</Badge> : null}
                        {p.positions[0] && slotsOf({ ...p, positions: [p.positions[0]] })[0] !== pos ? <Badge>Secondary</Badge> : null}
                        <button type="button" disabled={i === 0} aria-label={`Move ${fullName(p)} up at ${pos}`} onClick={() => move(pos, p.id, -1)} className="rounded p-1 text-muted hover:text-ink disabled:opacity-30">
                          <ArrowUp className="size-4" />
                        </button>
                        <button
                          type="button"
                          disabled={i === list.length - 1}
                          aria-label={`Move ${fullName(p)} down at ${pos}`}
                          onClick={() => move(pos, p.id, 1)}
                          className="rounded p-1 text-muted hover:text-ink disabled:opacity-30"
                        >
                          <ArrowDown className="size-4" />
                        </button>
                      </li>
                    ))}
                  </ol>
                )}
              </div>
            );
          })}
        </div>
      </Card>
    </div>
  );
}

/* ---------------- Attendance ---------------- */

const MARKS: { key: Mark | "present"; label: string }[] = [
  { key: "present", label: "Present" },
  { key: "late", label: "Late" },
  { key: "excused", label: "Excused" },
  { key: "unexcused", label: "Unexcused" },
];

function AttendanceTab({ state, set }: { state: TeamState; set: (fn: (s: TeamState) => TeamState) => void }) {
  const [date, setDate] = useState(isoIn(0));
  const held = state.sessions.includes(date);
  const marks = state.attendance[date] ?? {};
  const setMark = (id: string, mark: Mark | "present") =>
    set((s) => {
      const day = { ...(s.attendance[date] ?? {}) };
      if (mark === "present") delete day[id];
      else day[id] = mark;
      return { ...s, attendance: { ...s.attendance, [date]: day }, sessions: s.sessions.includes(date) ? s.sessions : [...s.sessions, date].sort() };
    });
  const absent = Object.values(marks).filter((m) => m !== "late").length;
  return (
    <Card>
      <CardHeader>
        <div>
          <CardTitle>Attendance</CardTitle>
          <CardDescription>Everyone starts as Present. Only mark the exceptions.</CardDescription>
        </div>
        <div className="flex items-end gap-2">
          <Field label="Session date" htmlFor="cf-date">
            <Input id="cf-date" type="date" value={date} onChange={(e) => setDate(e.target.value || isoIn(0))} />
          </Field>
          {!held ? (
            <Button variant="secondary" onClick={() => set((s) => ({ ...s, sessions: [...s.sessions, date].sort() }))}>
              Save session
            </Button>
          ) : (
            <Badge tone="success" className="mb-2">
              Saved: {state.players.length - absent} present, {absent} absent
            </Badge>
          )}
        </div>
      </CardHeader>
      <ul className="divide-y divide-line">
        {state.players.map((p) => {
          const current = marks[p.id] ?? "present";
          return (
            <li key={p.id} className="flex flex-wrap items-center gap-2 px-4 py-2.5">
              <span className="w-7 font-display font-semibold">{p.number}</span>
              <span className="min-w-32 flex-1 text-sm font-medium">{fullName(p)}</span>
              <div role="radiogroup" aria-label={`Attendance for ${fullName(p)}`} className="flex gap-1">
                {MARKS.map((m) => (
                  <button
                    key={m.key}
                    type="button"
                    role="radio"
                    aria-checked={current === m.key}
                    onClick={() => setMark(p.id, m.key)}
                    className={cn(
                      "min-h-9 rounded-lg border px-2.5 text-xs font-medium",
                      current === m.key ? "border-accent bg-accent/15 text-ink" : "border-line text-muted hover:text-ink",
                    )}
                  >
                    {m.label}
                  </button>
                ))}
              </div>
            </li>
          );
        })}
      </ul>
      {state.sessions.length ? (
        <p className="border-t border-line px-4 py-2.5 text-xs text-muted">
          {state.sessions.length} sessions saved: {state.sessions.slice(-6).map((d) => fmtDate(d)).join(", ")}
        </p>
      ) : null}
    </Card>
  );
}

/* ---------------- Notes ---------------- */

function NotesTab({ state, set }: { state: TeamState; set: (fn: (s: TeamState) => TeamState) => void }) {
  const [playerId, setPlayerId] = useState(state.players[0]?.id ?? "");
  const [corner, setCorner] = useState<TeamNote["corner"]>("technical");
  const [text, setText] = useState("");
  const [filter, setFilter] = useState("all");
  const shown = state.notes.filter((n) => filter === "all" || n.playerId === filter);
  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(0,360px)_minmax(0,1fr)]">
      <Card>
        <CardHeader>
          <CardTitle>Add a coaching note</CardTitle>
        </CardHeader>
        <CardContent>
          <form
            className="space-y-3"
            onSubmit={(e) => {
              e.preventDefault();
              if (!text.trim() || !playerId) return;
              set((s) => ({ ...s, notes: [{ id: `n-${Date.now().toString(36)}`, playerId, date: isoIn(0), corner, text: text.trim() }, ...s.notes] }));
              setText("");
            }}
          >
            <Field label="Player" htmlFor="cf-note-player">
              <Select id="cf-note-player" value={playerId} onChange={(e) => setPlayerId(e.target.value)}>
                {state.players.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.number}. {fullName(p)}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Area" htmlFor="cf-note-corner">
              <Select id="cf-note-corner" value={corner} onChange={(e) => setCorner(e.target.value as TeamNote["corner"])}>
                <option value="technical">Technical</option>
                <option value="tactical">Tactical</option>
                <option value="physical">Physical</option>
                <option value="psychological">Psychological</option>
              </Select>
            </Field>
            <Field label="Note" htmlFor="cf-note-text">
              <Textarea id="cf-note-text" value={text} onChange={(e) => setText(e.target.value)} placeholder="What did you see in training or the match?" />
            </Field>
            <Button type="submit" disabled={!text.trim()}>
              <Plus /> Save note
            </Button>
          </form>
        </CardContent>
      </Card>
      <Card>
        <CardHeader>
          <CardTitle>Notes</CardTitle>
          <div>
            <label htmlFor="cf-note-filter" className="sr-only">
              Filter notes by player
            </label>
            <Select id="cf-note-filter" value={filter} onChange={(e) => setFilter(e.target.value)} className="h-8 w-44">
              <option value="all">All players</option>
              {state.players.map((p) => (
                <option key={p.id} value={p.id}>
                  {fullName(p)}
                </option>
              ))}
            </Select>
          </div>
        </CardHeader>
        {shown.length === 0 ? (
          <Empty>No notes yet. Add the first one after your next session.</Empty>
        ) : (
          <ul className="divide-y divide-line">
            {shown.map((n) => {
              const p = state.players.find((x) => x.id === n.playerId);
              return (
                <li key={n.id} className="flex items-start gap-3 px-4 py-3">
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium text-ink">
                      {p ? fullName(p) : "Removed player"} <span className="font-normal text-muted">· {fmtDate(n.date)}</span>
                    </p>
                    <p className="mt-0.5 text-sm text-ink/90">{n.text}</p>
                    <Badge className="mt-1.5">{n.corner[0].toUpperCase() + n.corner.slice(1)}</Badge>
                  </div>
                  <button type="button" aria-label="Delete note" className="rounded-md p-1 text-muted hover:bg-raised hover:text-danger" onClick={() => set((s) => ({ ...s, notes: s.notes.filter((x) => x.id !== n.id) }))}>
                    <Trash2 className="size-4" />
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </Card>
    </div>
  );
}

/* ---------------- Matches ---------------- */

const BLANK_FIXTURE = { date: "", time: "", opponent: "", field: "", type: "League" as FixtureType, home: true };
const OPPONENTS = STANDINGS.map((r) => r.team).filter((t) => t !== LEAGUE.ourTeam);
const byDateTime = (a: Fixture, b: Fixture) => (a.date + a.time < b.date + b.time ? -1 : 1);

function FixtureRow({ f, onEdit, onDelete }: { f: Fixture; onEdit: () => void; onDelete: () => void }) {
  const past = daysFromToday(f.date) < 0;
  return (
    <li className={cn("flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3", past && "opacity-70")}>
      <div className="w-24 shrink-0">
        <p className="font-display text-base font-semibold text-ink">{fmtDate(f.date, { weekday: "short", month: "short", day: "numeric" })}</p>
        <p className="text-xs text-muted">{relDay(f.date)}</p>
      </div>
      <div className="min-w-44 flex-1">
        <p className="text-sm font-medium text-ink">
          {f.home ? "vs" : "at"} {f.opponent}
        </p>
        <p className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs text-muted">
          <span className="inline-flex items-center gap-1">
            <Clock className="size-3.5" aria-hidden="true" /> {fmtTime(f.time)}
          </span>
          <span className="inline-flex items-center gap-1">
            <MapPin className="size-3.5" aria-hidden="true" /> {f.field || "Field to be confirmed"}
          </span>
        </p>
      </div>
      <div className="flex items-center gap-1.5">
        <Badge tone={f.type === "League" ? "teal" : f.type === "Tournament" ? "accent" : "neutral"}>{f.type}</Badge>
        <Badge>{f.home ? "Home" : "Away"}</Badge>
        <button type="button" aria-label={`Edit match against ${f.opponent}`} onClick={onEdit} className="rounded-md p-1.5 text-muted hover:bg-raised hover:text-ink">
          <Pencil className="size-4" />
        </button>
        <button type="button" aria-label={`Delete match against ${f.opponent}`} onClick={onDelete} className="rounded-md p-1.5 text-muted hover:bg-raised hover:text-danger">
          <Trash2 className="size-4" />
        </button>
      </div>
    </li>
  );
}

function MatchesTab({ state, set }: { state: TeamState; set: (fn: (s: TeamState) => TeamState) => void }) {
  const [draft, setDraft] = useState(BLANK_FIXTURE);
  const [editing, setEditing] = useState<string | null>(null);
  const [typeFilter, setTypeFilter] = useState<"All" | FixtureType>("All");
  const shown = state.fixtures.filter((f) => typeFilter === "All" || f.type === typeFilter);
  const upcoming = shown.filter((f) => daysFromToday(f.date) >= 0).sort(byDateTime);
  const past = shown.filter((f) => daysFromToday(f.date) < 0).sort((a, b) => byDateTime(b, a));
  const valid = draft.date && draft.opponent.trim();
  const startEdit = (f: Fixture) => {
    setEditing(f.id);
    setDraft({ date: f.date, time: f.time, opponent: f.opponent, field: f.field, type: f.type, home: f.home });
  };
  const remove = (id: string) => {
    set((s) => ({ ...s, fixtures: s.fixtures.filter((x) => x.id !== id) }));
    if (editing === id) {
      setEditing(null);
      setDraft(BLANK_FIXTURE);
    }
  };

  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(0,360px)_minmax(0,1fr)]">
      <Card>
        <CardHeader>
          <CardTitle>{editing ? "Edit match" : "Add a match"}</CardTitle>
        </CardHeader>
        <CardContent>
          <form
            className="space-y-3"
            onSubmit={(e) => {
              e.preventDefault();
              if (!valid) return;
              const clean = { ...draft, opponent: draft.opponent.trim(), field: draft.field.trim() };
              set((s) => ({
                ...s,
                fixtures: editing ? s.fixtures.map((f) => (f.id === editing ? { ...f, ...clean } : f)) : [...s.fixtures, { id: `fx-${Date.now().toString(36)}`, ...clean }],
              }));
              // Keep the date, field and type so a tournament day with several games is quick to enter.
              setDraft(editing ? BLANK_FIXTURE : { ...BLANK_FIXTURE, date: draft.date, field: clean.field, type: draft.type, home: draft.home });
              setEditing(null);
            }}
          >
            <div className="grid grid-cols-2 gap-2">
              <Field label="Date" htmlFor="fx-date">
                <Input id="fx-date" type="date" required value={draft.date} onChange={(e) => setDraft({ ...draft, date: e.target.value })} />
              </Field>
              <Field label="Time" htmlFor="fx-time">
                <Input id="fx-time" type="time" value={draft.time} onChange={(e) => setDraft({ ...draft, time: e.target.value })} />
              </Field>
            </div>
            <Field label="Opponent" htmlFor="fx-opp">
              <Input id="fx-opp" required list="fx-opponents" value={draft.opponent} onChange={(e) => setDraft({ ...draft, opponent: e.target.value })} placeholder="Pick a league team or type a name" />
              <datalist id="fx-opponents">
                {OPPONENTS.map((o) => (
                  <option key={o} value={o} />
                ))}
              </datalist>
            </Field>
            <Field label="Field" htmlFor="fx-field">
              <Input id="fx-field" value={draft.field} onChange={(e) => setDraft({ ...draft, field: e.target.value })} placeholder="Complex and field number" />
            </Field>
            <div className="grid grid-cols-2 gap-2">
              <Field label="Type" htmlFor="fx-type">
                <Select id="fx-type" value={draft.type} onChange={(e) => setDraft({ ...draft, type: e.target.value as FixtureType })}>
                  {FIXTURE_TYPES.map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </Select>
              </Field>
              <Field label="Home or away" htmlFor="fx-home">
                <Select id="fx-home" value={draft.home ? "home" : "away"} onChange={(e) => setDraft({ ...draft, home: e.target.value === "home" })}>
                  <option value="home">Home</option>
                  <option value="away">Away</option>
                </Select>
              </Field>
            </div>
            <div className="flex gap-2">
              <Button type="submit" disabled={!valid}>
                <Plus /> {editing ? "Save changes" : "Add match"}
              </Button>
              {editing ? (
                <Button
                  variant="outline"
                  onClick={() => {
                    setEditing(null);
                    setDraft(BLANK_FIXTURE);
                  }}
                >
                  Cancel
                </Button>
              ) : null}
            </div>
            <p className="text-xs text-muted">Saved in this browser only, like the roster.</p>
          </form>
        </CardContent>
      </Card>

      <div className="space-y-4">
        <Card>
          <CardHeader>
            <div>
              <CardTitle>Upcoming matches</CardTitle>
              <CardDescription>{upcoming.length} scheduled</CardDescription>
            </div>
            <div>
              <label htmlFor="fx-filter" className="sr-only">
                Filter by type
              </label>
              <Select id="fx-filter" value={typeFilter} onChange={(e) => setTypeFilter(e.target.value as "All" | FixtureType)} className="h-8 w-36">
                <option value="All">All types</option>
                {FIXTURE_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </Select>
            </div>
          </CardHeader>
          {upcoming.length === 0 ? (
            <Empty>No upcoming matches yet. Add the next one with the form, or check the schedule on GotSport.</Empty>
          ) : (
            <ul className="divide-y divide-line">
              {upcoming.map((f) => (
                <FixtureRow key={f.id} f={f} onEdit={() => startEdit(f)} onDelete={() => remove(f.id)} />
              ))}
            </ul>
          )}
          <p className="border-t border-line px-4 py-2.5 text-xs">
            <a href={LEAGUE.sourceUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-accent-text hover:underline">
              League schedule on GotSport <ExternalLink className="size-3.5" aria-hidden="true" />
            </a>
          </p>
        </Card>
        {past.length ? (
          <Card>
            <CardHeader>
              <CardTitle>Past matches</CardTitle>
              <CardDescription>{past.length} played or passed</CardDescription>
            </CardHeader>
            <ul className="divide-y divide-line">
              {past.map((f) => (
                <FixtureRow key={f.id} f={f} onEdit={() => startEdit(f)} onDelete={() => remove(f.id)} />
              ))}
            </ul>
          </Card>
        ) : null}
      </div>
    </div>
  );
}

/* ---------------- Page ---------------- */

export default function ConcordeFirePage() {
  const { toast } = useApp();
  const [state, setState] = useState<TeamState | null>(null);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- one-time read of this browser's saved team
    setState(loadState());
  }, []);

  const set = (fn: (s: TeamState) => TeamState) =>
    setState((prev) => {
      const next = fn(prev ?? EMPTY_STATE);
      saveState(next);
      return next;
    });

  const us = STANDINGS.find((r) => r.team === LEAGUE.ourTeam);
  const hasRoster = !!state && state.players.length > 0;
  const nextMatch = state?.fixtures.filter((f) => daysFromToday(f.date) >= 0).sort(byDateTime)[0];

  return (
    <div>
      <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
        <div className="flex items-center gap-3">
          <span className="flex size-10 items-center justify-center rounded-lg bg-accent font-display text-lg font-bold text-bg" aria-hidden="true">
            P
          </span>
          <div>
            <h1 className="font-display text-2xl font-semibold text-ink">{TEAM_NAME}</h1>
            <p className="text-sm text-muted">
              {us ? `${ORDINAL[us.rank - 1] ?? us.rank} of ${STANDINGS.length} in Bracket A · ${us.w} wins, ${us.d} draws, ${us.l} ${us.l === 1 ? "loss" : "losses"} · ${us.pts} points` : "Team workspace"}
            </p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          {hasRoster ? (
            <>
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  downloadFile("concorde-fire-u17-west-elite-backup.json", JSON.stringify(state, null, 2), "application/json");
                  toast("Backup downloaded to this device.");
                }}
              >
                <Download /> Backup
              </Button>
              <Button
                variant="danger"
                size="sm"
                onClick={() => {
                  if (window.confirm("Remove the roster, matches, depth chart, attendance and notes from this browser?")) {
                    clearState();
                    setState(EMPTY_STATE);
                    toast("Team data removed from this browser.", "info");
                  }
                }}
              >
                <Trash2 /> Clear team data
              </Button>
            </>
          ) : null}
          <Button asChild variant="ghost" size="sm">
            <Link href="/">Promesa demo</Link>
          </Button>
        </div>
      </div>

      {nextMatch ? (
        <div className="mb-4 flex flex-wrap items-center gap-x-4 gap-y-1 rounded-xl border border-accent/40 bg-accent/10 px-4 py-3 text-sm">
          <span className="inline-flex items-center gap-1.5 font-display font-semibold text-ink">
            <CalendarDays className="size-4 text-accent-text" aria-hidden="true" /> Next match
          </span>
          <span className="text-ink">
            {nextMatch.home ? "vs" : "at"} {nextMatch.opponent}
          </span>
          <span className="text-muted">
            {fmtDate(nextMatch.date, { weekday: "short", month: "short", day: "numeric" })} ({relDay(nextMatch.date).toLowerCase()}) · {fmtTime(nextMatch.time)} ·{" "}
            {nextMatch.field || "Field to be confirmed"} · {nextMatch.type}
          </span>
        </div>
      ) : null}

      {!state ? (
        <p className="text-sm text-muted" role="status">
          Loading your team
        </p>
      ) : (
        <Tabs defaultValue="table">
          <TabsList>
            <TabsTrigger value="table">League table</TabsTrigger>
            <TabsTrigger value="matches">Matches</TabsTrigger>
            <TabsTrigger value="depth">Depth chart</TabsTrigger>
            <TabsTrigger value="roster">Roster</TabsTrigger>
            <TabsTrigger value="attendance">Attendance</TabsTrigger>
            <TabsTrigger value="notes">Notes</TabsTrigger>
          </TabsList>
          <TabsContent value="table">
            <LeagueTable />
          </TabsContent>
          <TabsContent value="matches">
            <MatchesTab state={state} set={set} />
          </TabsContent>
          {(["depth", "roster", "attendance", "notes"] as const).map((tab) => (
            <TabsContent key={tab} value={tab}>
              {!hasRoster ? (
                <RosterSetup
                  onLoad={(players) => {
                    set((s) => ({ ...s, players }));
                    toast(`${players.length} players loaded. Saved in this browser only.`);
                  }}
                />
              ) : tab === "depth" ? (
                <DepthTab state={state} set={set} />
              ) : tab === "roster" ? (
                <RosterTab state={state} set={set} />
              ) : tab === "attendance" ? (
                <AttendanceTab state={state} set={set} />
              ) : (
                <NotesTab key={state.players.length} state={state} set={set} />
              )}
            </TabsContent>
          ))}
        </Tabs>
      )}
    </div>
  );
}
