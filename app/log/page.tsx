"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { Check, ListChecks, Loader2, Mic, Pencil, RotateCcw, Square, Trash2 } from "lucide-react";
import { principleFor } from "@/data/principles";
import { TEAMS, type Corner, type Player, type TeamKey } from "@/data/types";
import { heroNoteCards, heroTranscript, saveNoteCards } from "@/lib/actions";
import { allowedCorners, can } from "@/lib/permissions";
import { makeRng } from "@/lib/rng";
import { presentThisWeek } from "@/lib/selectors";
import { useApp } from "@/lib/store";
import { cn } from "@/lib/utils";
import { PrincipleChip } from "@/components/methodology/PrincipleChip";
import { Avatar, CornerTag, NoAccess, PageHeader, PositionChip, ProgressBar } from "@/components/common";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Field, Select, Textarea } from "@/components/ui/input";

type Sentiment = "positive" | "focus";
interface Draft {
  key: string;
  playerId: string;
  text: string;
  corner: Corner;
  sentiment: Sentiment;
  principleId?: string;
}
interface Script {
  transcript: string;
  drafts: Draft[];
}
type Line = { say: (n: string) => string; note: string; corner: Corner; sentiment: Sentiment; gk?: boolean };

/** Four prewritten voice notes. Player names are filled in from the coach's own squad. */
const SCRIPTS: { intro: string; outro: string; lines: Line[] }[] = [
  {
    intro: "Okay, quick notes from tonight, build-up session.",
    outro: "That's it for tonight.",
    lines: [
      { say: (n) => `${n} was excellent receiving on the half turn, opened up and played forward nearly every time.`, note: "Excellent receiving on the half turn. Opened his body and played forward nearly every time.", corner: "technical", sentiment: "positive" },
      { say: (n) => `${n} is still slow to react when we lose it, he watches the first pass before he presses.`, note: "Slow to react in defensive transition. Watches the first pass before pressing. Work on the 5 second counter-press rule.", corner: "tactical", sentiment: "focus" },
      { say: (n) => `${n} led the group really well tonight, loud, organized the back line in the 8v8.`, note: "Led the group well. Loud and organized the back line in the 8v8.", corner: "psychological", sentiment: "positive" },
      { say: (n) => `And ${n}, weak foot passing broke down again over distance, keep him on the wall pass series.`, note: "Weak foot passing breaks down over distance. Keep him on the wall pass series before training.", corner: "technical", sentiment: "focus" },
    ],
  },
  {
    intro: "Notes after the pressing session.",
    outro: "Good night overall, energy was high.",
    lines: [
      { say: (n) => `${n} read the pressing triggers really well, won it high three times off the back pass.`, note: "Read the pressing triggers well. Won the ball high three times off the back pass.", corner: "tactical", sentiment: "positive" },
      { say: (n) => `${n} drifted inside too early again and left the weak side open, need to show him the clips.`, note: "Drifts inside too early and leaves the weak side open. Review clips on holding width.", corner: "tactical", sentiment: "focus" },
      { say: (n) => `${n} in goal, starting position was brave, swept up twice behind the line and distribution was clean.`, note: "Brave starting position. Swept up twice behind the line and distributed cleanly.", corner: "tactical", sentiment: "positive", gk: true },
      { say: (n) => `${n} dropped his head after the mistake in the second game, have a word about resetting.`, note: "Head dropped after a mistake in the second game. Talk through his reset routine.", corner: "psychological", sentiment: "focus" },
    ],
  },
  {
    intro: "Finishing and final third today, here's what I saw.",
    outro: "End of notes.",
    lines: [
      { say: (n) => `${n} was sharp in the finishing circuit, across the keeper, six from eight on target.`, note: "Sharp in the finishing circuit. Finished across the keeper, six of eight on target.", corner: "technical", sentiment: "positive" },
      { say: (n) => `${n} is timing his runs in behind much better, went on the open body shape like we talked about.`, note: "Timing of runs in behind is improving. Goes on the open body shape of the passer.", corner: "tactical", sentiment: "positive" },
      { say: (n) => `${n} needs to scan earlier, took an extra touch every time he received between the lines.`, note: "Needs to scan earlier. Took an extra touch each time he received between the lines.", corner: "technical", sentiment: "focus" },
    ],
  },
  {
    intro: "Match day notes, quick ones before I forget.",
    outro: "I'll tag the clips tomorrow.",
    lines: [
      { say: (n) => `${n} was our best player, demanded the ball under pressure and set the tempo all game.`, note: "Best player on the day. Demanded the ball under pressure and set the tempo.", corner: "psychological", sentiment: "positive" },
      { say: (n) => `${n} struggled in the one v one defending, body shape was square, he got turned twice.`, note: "Struggled in 1v1 defending. Body shape was square and he was turned twice. Add channel defending reps.", corner: "technical", sentiment: "focus" },
      { say: (n) => `${n} came on for the last twenty and changed the game, direct, positive, great attitude off the bench.`, note: "Changed the game in the last twenty minutes. Direct and positive with a great attitude off the bench.", corner: "psychological", sentiment: "positive" },
      { say: (n) => `${n} commanded the box on set pieces, organized the marking early, big improvement.`, note: "Commanded the box on set pieces and organized the marking early. Clear improvement.", corner: "tactical", sentiment: "positive", gk: true },
    ],
  },
];

function buildScript(round: number, squad: Player[], corners: Corner[]): Script {
  // When Marcus Reed is in the coach's squad, his note is always the first one in the rotation.
  const hero = squad.find((p) => p.hero);
  const cycle = hero ? SCRIPTS.length + 1 : SCRIPTS.length;
  const slot = round % cycle;
  if (hero && slot === 0) {
    return {
      transcript: heroTranscript,
      drafts: heroNoteCards().map((c, i) => ({
        key: `r${round}-${i}`,
        playerId: c.playerId,
        text: c.text,
        corner: corners.includes(c.corner) ? c.corner : corners[0],
        sentiment: c.sentiment,
        principleId: c.principleId,
      })),
    };
  }
  const tpl = SCRIPTS[hero ? slot - 1 : slot];
  const rng = makeRng(`voice-${round}-${squad.length}`);
  const available = squad.filter((p) => p.status !== "injured");
  const pool = rng.shuffle(available.length >= 4 ? available : squad);
  const keepers = pool.filter((p) => p.position === "GK");
  const outfield = pool.filter((p) => p.position !== "GK");
  const used = new Set<string>();
  const take = (gk?: boolean) => {
    const from = gk ? [...keepers, ...outfield] : [...outfield, ...keepers];
    const p = from.find((x) => !used.has(x.id)) ?? pool[0];
    used.add(p.id);
    return p;
  };
  const said: string[] = [];
  const drafts: Draft[] = tpl.lines.map((l, i) => {
    const p = take(l.gk);
    said.push(l.say(p.firstName));
    return { key: `r${round}-${i}`, playerId: p.id, text: l.note, corner: corners.includes(l.corner) ? l.corner : corners[0], sentiment: l.sentiment, principleId: principleFor(l.note) };
  });
  return { transcript: [tpl.intro, ...said, tpl.outro].join(" "), drafts };
}

const fmtTime = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;

export default function LogPage() {
  const { db, update, role, persona, visiblePlayers, team, teamLock, toast } = useApp();
  const params = useSearchParams();
  const teamParam = (TEAMS as string[]).includes(params.get("team") ?? "") ? (params.get("team") as TeamKey) : null;
  const corners = allowedCorners(role);
  const [phase, setPhase] = useState<"idle" | "recording" | "processing" | "review">("idle");
  const [seconds, setSeconds] = useState(0);
  const [round, setRound] = useState(0);
  const [drafts, setDrafts] = useState<Draft[]>([]);
  const [transcript, setTranscript] = useState("");
  const [editing, setEditing] = useState<string | null>(null);
  const downAt = useRef(0);
  const held = useRef(false);
  const timer = useRef<number | null>(null);

  // A team passed from the calendar ("Record voice note") scopes the squad for roles that are not locked to one team.
  const scopedTeam: TeamKey | null = teamLock ?? (teamParam && visiblePlayers.some((p) => p.team === teamParam) ? teamParam : null);
  const squad = useMemo(() => {
    const list = scopedTeam ? visiblePlayers.filter((p) => p.team === scopedTeam || p.playingUpTo === scopedTeam) : visiblePlayers;
    return [...list].sort((a, b) => a.name.localeCompare(b.name));
  }, [visiblePlayers, scopedTeam]);
  // Only players who were present at a session this week count as needing a note.
  const present = squad.filter((p) => presentThisWeek(db, p));
  const loggedThisWeek = present.filter((p) => p.lastLoggedDaysAgo <= 7).length;
  const coverage = present.length ? Math.round((loggedThisWeek / present.length) * 100) : 100;
  const teamLabel = scopedTeam ?? (team === "All" ? "All teams" : team);

  useEffect(() => {
    if (phase !== "recording") return;
    const id = window.setInterval(() => setSeconds((s) => s + 1), 1000);
    return () => window.clearInterval(id);
  }, [phase]);
  useEffect(() => () => {
    if (timer.current) window.clearTimeout(timer.current);
  }, []);

  if (!can(role, "addObservation") || corners.length === 0) return <NoAccess />;
  if (squad.length === 0) return <NoAccess title="No players in view" detail="Pick a team in the top bar to log a voice note." />;

  const start = () => {
    downAt.current = Date.now();
    setSeconds(0);
    setPhase("recording");
  };
  const stop = () => {
    setPhase("processing");
    const script = buildScript(round, squad, corners);
    timer.current = window.setTimeout(() => {
      setTranscript(script.transcript);
      setDrafts(script.drafts);
      setRound((r) => r + 1);
      setPhase("review");
    }, 1400);
  };
  // Hold to record. A quick tap also works: tap once to start and again to stop.
  const press = () => {
    if (phase === "recording") {
      held.current = false;
      stop();
    } else if (phase === "idle" || phase === "review") {
      held.current = true;
      start();
    }
  };
  const release = () => {
    if (!held.current) return;
    held.current = false;
    if (phase === "recording" && Date.now() - downAt.current > 450) stop();
  };

  const patch = (key: string, p: Partial<Draft>) => setDrafts((d) => d.map((x) => (x.key === key ? { ...x, ...p } : x)));
  const reset = () => {
    setPhase("idle");
    setDrafts([]);
    setTranscript("");
    setEditing(null);
  };
  const save = () => {
    const cards = drafts.map((d) => ({ playerId: d.playerId, text: d.text.trim(), corner: d.corner, sentiment: d.sentiment, principleId: d.principleId ?? principleFor(d.text) }));
    const ids = new Set(cards.map((c) => c.playerId));
    update((d) => saveNoteCards(d, cards, { id: persona.staffId ?? "", name: persona.name, role: persona.title }));
    toast(`${cards.length} ${cards.length === 1 ? "observation" : "observations"} saved to ${ids.size} player ${ids.size === 1 ? "timeline" : "timelines"}`);
    reset();
  };

  const recording = phase === "recording";
  return (
    <div className="mx-auto max-w-xl">
      <PageHeader
        title="Voice note"
        subtitle="Hold the button and talk through the session. Promesa turns it into tagged observations per player."
        actions={<Badge tone="info">Team: {teamLabel}</Badge>}
      />

      <Card className="mb-4">
        <CardContent>
          {present.length === 0 ? (
            <p className="text-sm text-muted">
              No players were marked present at a session this week, so nobody is waiting for a note.{" "}
              <Link href="/calendar" className="font-medium text-accent-text hover:underline">
                Open the calendar
              </Link>
            </p>
          ) : (
            <>
              <div className="mb-1.5 flex items-center justify-between gap-2 text-sm">
                <span className="text-ink">
                  Logged {loggedThisWeek} of {present.length} players this week
                </span>
                <span className="text-muted">{coverage}%</span>
              </div>
              <ProgressBar value={coverage} label="Logging coverage this week" />
              <p className="mt-1.5 text-xs text-muted">
                {loggedThisWeek === present.length ? "All players logged this week. Nice work." : "Only players who were present at a session this week are counted."}
              </p>
            </>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardContent className="flex flex-col items-center gap-4 py-8">
          <div data-tour="record" className="flex flex-col items-center gap-4 rounded-2xl px-8 py-4">
            <button
              type="button"
              disabled={phase === "processing"}
              aria-pressed={recording}
              aria-label={recording ? "Recording. Release or press again to stop" : "Hold to record a voice note"}
              onPointerDown={(e) => {
                e.preventDefault();
                e.currentTarget.focus();
                press();
              }}
              onPointerUp={release}
              onPointerLeave={release}
              onPointerCancel={release}
              onContextMenu={(e) => e.preventDefault()}
              onKeyDown={(e) => {
                if ((e.key === " " || e.key === "Enter") && !e.repeat) {
                  e.preventDefault();
                  press();
                }
              }}
              onKeyUp={(e) => {
                if (e.key === " " || e.key === "Enter") {
                  e.preventDefault();
                  release();
                }
              }}
              className={cn(
                "flex size-36 touch-none select-none items-center justify-center rounded-full border-4 transition-colors",
                recording ? "pulse-ring border-accent bg-accent text-bg" : "border-accent/60 bg-raised text-accent-text hover:bg-[#2a3a50]",
                phase === "processing" && "opacity-60",
              )}
            >
              {phase === "processing" ? (
                <Loader2 className="size-12 animate-spin" aria-hidden="true" />
              ) : recording ? (
                <Square className="size-11" aria-hidden="true" />
              ) : (
                <Mic className="size-14" aria-hidden="true" />
              )}
            </button>
            <div className="flex h-10 items-center gap-1" aria-hidden="true">
              {Array.from({ length: 24 }, (_, i) => (
                <span
                  key={i}
                  className={cn("w-1 rounded-full", recording ? "wave-bar bg-accent" : "bg-line")}
                  style={{ height: recording ? 12 + ((i * 7) % 5) * 6 : 6, animationDelay: `${(i % 6) * 0.11}s` }}
                />
              ))}
            </div>
          </div>
          <div className="text-center" aria-live="polite">
            {phase === "idle" ? (
              <>
                <p className="font-display text-lg font-semibold text-ink">Hold to record</p>
                <p className="text-sm text-muted">Or tap once to start and again to stop. Space bar works too.</p>
              </>
            ) : null}
            {recording ? (
              <>
                <p className="font-display text-3xl font-semibold text-accent-text">{fmtTime(seconds)}</p>
                <p className="text-sm text-muted">Recording. Release or tap again to finish.</p>
              </>
            ) : null}
            {phase === "processing" ? (
              <>
                <p className="font-display text-lg font-semibold text-ink">Transcribing and extracting observations</p>
                <p className="text-sm text-muted">Matching names to your squad list.</p>
              </>
            ) : null}
            {phase === "review" ? (
              <>
                <p className="font-display text-lg font-semibold text-ink">Review below, then confirm</p>
                <p className="text-sm text-muted">Hold the button again to replace this note with a new one.</p>
              </>
            ) : null}
          </div>
          <p className="text-xs text-muted">Simulated transcription for the demo. No audio is recorded or sent anywhere.</p>
        </CardContent>
      </Card>

      {phase === "review" ? (
        <div className="mt-4 space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Transcript</CardTitle>
              <Badge>{fmtTime(Math.max(seconds, 38))} voice note</Badge>
            </CardHeader>
            <CardContent>
              <p className="text-sm leading-relaxed text-ink/90">{transcript}</p>
            </CardContent>
          </Card>

          <section aria-labelledby="extracted-h">
            <div className="mb-2 flex items-center justify-between gap-2">
              <h2 id="extracted-h" className="flex items-center gap-2 font-display text-[15px] font-semibold text-ink">
                <ListChecks className="size-4 text-accent-text" aria-hidden="true" /> Extracted observations
              </h2>
              <span className="text-xs text-muted">{drafts.length} found</span>
            </div>
            <ul className="space-y-3">
              {drafts.map((d) => {
                const p = db.players.find((x) => x.id === d.playerId);
                const isEditing = editing === d.key;
                return (
                  <li key={d.key}>
                    <Card>
                      <CardContent className="space-y-2.5 p-3.5">
                        <div className="flex items-center gap-2.5">
                          <Avatar name={p?.name ?? "Player"} size={30} />
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-sm font-semibold text-ink">{p?.name}</p>
                            <p className="text-xs text-muted">
                              {p?.team} · #{p?.number}
                            </p>
                          </div>
                          {p ? <PositionChip position={p.position} /> : null}
                          <Button variant="ghost" size="icon" aria-label={isEditing ? `Finish editing note for ${p?.name}` : `Edit note for ${p?.name}`} onClick={() => setEditing(isEditing ? null : d.key)}>
                            {isEditing ? <Check /> : <Pencil />}
                          </Button>
                          <Button variant="ghost" size="icon" aria-label={`Remove note for ${p?.name}`} onClick={() => setDrafts((x) => x.filter((y) => y.key !== d.key))}>
                            <Trash2 />
                          </Button>
                        </div>
                        {isEditing ? (
                          <div className="space-y-2.5">
                            <Field label="Player" htmlFor={`${d.key}-player`}>
                              <Select id={`${d.key}-player`} value={d.playerId} onChange={(e) => patch(d.key, { playerId: e.target.value })}>
                                {squad.map((s) => (
                                  <option key={s.id} value={s.id}>
                                    {s.name} ({s.team} {s.position})
                                  </option>
                                ))}
                              </Select>
                            </Field>
                            <Field label="Note" htmlFor={`${d.key}-text`}>
                              <Textarea id={`${d.key}-text`} value={d.text} onChange={(e) => patch(d.key, { text: e.target.value, principleId: undefined })} />
                            </Field>
                            <div className="grid grid-cols-2 gap-2.5">
                              <Field label="Corner" htmlFor={`${d.key}-corner`}>
                                <Select id={`${d.key}-corner`} value={d.corner} onChange={(e) => patch(d.key, { corner: e.target.value as Corner })}>
                                  {corners.map((c) => (
                                    <option key={c} value={c}>
                                      {c[0].toUpperCase() + c.slice(1)}
                                    </option>
                                  ))}
                                </Select>
                              </Field>
                              <Field label="Type" htmlFor={`${d.key}-sent`}>
                                <Select id={`${d.key}-sent`} value={d.sentiment} onChange={(e) => patch(d.key, { sentiment: e.target.value as Sentiment })}>
                                  <option value="positive">Positive</option>
                                  <option value="focus">Focus</option>
                                </Select>
                              </Field>
                            </div>
                          </div>
                        ) : (
                          <>
                            <p className="text-sm text-ink">{d.text}</p>
                            <div className="flex flex-wrap gap-1.5">
                              <CornerTag corner={d.corner} />
                              <Badge tone={d.sentiment === "positive" ? "success" : "accent"}>{d.sentiment === "positive" ? "Positive" : "Focus"}</Badge>
                              <Badge>Voice note</Badge>
                              <PrincipleChip principleId={d.principleId ?? principleFor(d.text)} />
                            </div>
                          </>
                        )}
                      </CardContent>
                    </Card>
                  </li>
                );
              })}
            </ul>
            {drafts.length === 0 ? <p className="rounded-xl border border-dashed border-line px-4 py-6 text-center text-sm text-muted">All observations removed. Record again or discard.</p> : null}
          </section>

          <div className="sticky bottom-3 flex gap-2 rounded-xl border border-line bg-surface p-2.5 shadow-2xl">
            <Button variant="outline" className="flex-1" onClick={reset}>
              <RotateCcw /> Discard
            </Button>
            <Button className="flex-[2]" size="lg" disabled={drafts.length === 0 || drafts.some((d) => !d.text.trim())} onClick={save}>
              <Check /> Confirm and save
            </Button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
