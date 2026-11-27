"use client";

import { useState } from "react";
import { CalendarDays, HeartPulse, MessageSquare, Play, Sprout } from "lucide-react";
import { RTP_STAGES } from "@/data/types";
import { daysFromToday, fmtDate, fmtDateLong, fmtMonth } from "@/lib/dates";
import { activeInjury, attendanceSummary, playerById } from "@/lib/selectors";
import { useApp } from "@/lib/store";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Dialog, DialogContent, DialogFooter, DialogTrigger } from "@/components/ui/dialog";
import { Field, Textarea } from "@/components/ui/input";
import { Avatar, CornerTag, NoAccess, PositionChip, ProgressBar, StatusPill } from "@/components/common";

function progressWord(n: number) {
  return n >= 75 ? "Nearly there" : n >= 50 ? "Good progress" : n >= 30 ? "Building" : "Just started";
}

export function ParentReportView({ playerId }: { playerId: string }) {
  const { db, toast } = useApp();
  const [open, setOpen] = useState(false);
  const [message, setMessage] = useState("");
  const p = playerById(db, playerId);
  if (!p) return <NoAccess title="Report not found" detail="This player is not in the current roster." />;

  const report = db.reports.find((r) => r.playerId === p.id);
  const focus = db.focusAreas.filter((f) => f.playerId === p.id).slice(0, 3);
  const clips = db.clips.filter((c) => c.playerIds.includes(p.id)).slice(0, 4);
  const injury = activeInjury(db, p.id);
  const sessions = db.sessions
    .filter((s) => s.team === p.team && daysFromToday(s.date) >= 0 && (s.type === "training" || s.type === "match"))
    .sort((a, b) => (a.date < b.date ? -1 : 1))
    .slice(0, 4);
  const trip = db.trips.find((t) => t.roster.some((e) => e.playerId === p.id && (e.role === "starter" || e.role === "sub")));
  const coach = report?.coachName ?? "the coach";
  const attendance = attendanceSummary(db, p.id);
  const growth = p.hero ? "about 2 cm in the last six weeks" : `about ${(p.growthRateCmPerMonth * 3).toFixed(1)} cm in the last three months`;

  const send = () => {
    setOpen(false);
    setMessage("");
    toast(`Message sent to ${coach}. Coaches reply within two school days.`);
  };

  return (
    <div className="mx-auto max-w-md space-y-4">
      <Card data-tour="report-summary">
        <CardContent className="space-y-3">
          <div className="flex items-center gap-3">
            <Avatar name={p.name} size={48} />
            <div className="min-w-0 flex-1">
              <h1 className="truncate font-serif text-2xl font-medium tracking-tight text-ink">{p.name}</h1>
              <p className="text-xs text-muted">
                {p.team} · #{p.number} · Atlanta United Academy
              </p>
            </div>
            <PositionChip position={p.position} />
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Badge tone="accent">Monthly report · {report ? fmtMonth(report.month) : "This month"}</Badge>
            <StatusPill player={p} />
          </div>
          <p className="text-[15px] leading-relaxed text-ink">{report?.summary ?? `${p.firstName} is settling in well. The first full report arrives at the end of the month.`}</p>
          <p className="text-xs text-muted">Written by {coach}, {p.team} Head Coach, from this month&apos;s coaching notes.</p>
          <p className="rounded-md bg-raised px-2.5 py-1.5 text-[11px] text-muted">Fictional player for demo purposes</p>
        </CardContent>
      </Card>

      <section aria-labelledby="focus-h">
        <h2 id="focus-h" className="mb-2 font-display text-base font-semibold">
          What {p.firstName} is working on
        </h2>
        <div className="space-y-2.5">
          {focus.length === 0 ? <p className="text-sm text-muted">Focus areas are set at the first plan review. Message the coach if you have questions.</p> : null}
          {focus.map((f) => (
            <Card key={f.id}>
              <CardContent className="space-y-2 p-3.5">
                <div className="flex items-start justify-between gap-2">
                  <span className="text-sm font-medium text-ink">{f.title}</span>
                  <CornerTag corner={f.corner} />
                </div>
                <p className="text-xs text-muted">
                  How: {f.drill}. Led by {f.ownerName}.
                </p>
                <div className="flex items-center gap-2">
                  <ProgressBar value={f.progress} label={`${f.title} progress`} />
                  <span className="whitespace-nowrap text-xs text-muted">
                    {f.progress}% · {progressWord(f.progress)}
                  </span>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      </section>

      {p.growthPhase ? (
        <Card className="border-warning/40">
          <CardContent className="flex gap-3 p-3.5">
            <Sprout className="mt-0.5 size-5 shrink-0 text-warning" aria-hidden="true" />
            <div>
              <h2 className="font-display text-sm font-semibold">A note on growth</h2>
              <p className="mt-1 text-sm leading-relaxed text-ink/90">
                {p.firstName} is in a growth phase, {growth}. This is normal and a good sign. While bones grow faster than muscles, his load is lighter for now: we
                train a little less and skip jumping and repeated sprint work. He still trains with the team, and we will build back up as his growth settles. Plenty
                of sleep and good meals help the most at home.
              </p>
              {p.status === "capped" ? (
                <p className="mt-2 text-sm leading-relaxed text-ink/90">
                  For the same reason he will play a little less on match days for now, up to {p.minutesCap ?? 60} minutes a game. This is about looking after him,
                  not about his form.
                </p>
              ) : null}
            </div>
          </CardContent>
        </Card>
      ) : null}

      {injury ? (
        <Card className="border-danger/40">
          <CardContent className="flex gap-3 p-3.5">
            <HeartPulse className="mt-0.5 size-5 shrink-0 text-danger" aria-hidden="true" />
            <div>
              <h2 className="font-display text-sm font-semibold">Injury update</h2>
              <p className="mt-1 text-sm leading-relaxed text-ink/90">
                {p.firstName} is recovering from an injury ({injury.bodyArea.toLowerCase()}). He is at the {RTP_STAGES[injury.stage].toLowerCase()} stage and our
                medical staff expect him back around {fmtDate(injury.estimatedReturn)}. He will not travel or play until he is cleared.
              </p>
            </div>
          </CardContent>
        </Card>
      ) : null}

      <div className="grid grid-cols-2 gap-2.5">
        <Card>
          <CardContent className="p-3.5">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-muted">Attendance</span>
            <div className="font-display text-2xl font-semibold text-ink">
              {attendance.total ? `${attendance.attended} of ${attendance.total}` : "No sessions yet"}
            </div>
            <span className="text-xs text-muted">
              {attendance.total ? `Attended ${attendance.attended} of ${attendance.total} training sessions in the last 4 weeks` : "Attendance shows after the first week"}
            </span>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-3.5">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-muted">Coach notes</span>
            <div className="font-display text-2xl font-semibold text-ink">{db.observations.filter((o) => o.playerId === p.id && daysFromToday(o.date) >= -30).length}</div>
            <span className="text-xs text-muted">In the last 30 days</span>
          </CardContent>
        </Card>
      </div>

      <section aria-labelledby="clips-h">
        <h2 id="clips-h" className="mb-2 font-display text-base font-semibold">
          Clips from this month
        </h2>
        <ul className="grid grid-cols-2 gap-2.5">
          {clips.map((c) => (
            <li key={c.id}>
              <div className="relative flex aspect-video items-center justify-center rounded-lg border border-line bg-raised text-muted">
                <Play className="size-6" aria-hidden="true" />
                <span className="absolute bottom-1 right-1.5 rounded bg-bg/80 px-1 text-[10px] text-ink">{c.duration}</span>
              </div>
              <p className="mt-1 line-clamp-2 text-xs text-ink">{c.title}</p>
              <p className="text-[11px] text-muted">{fmtDate(c.date)}</p>
            </li>
          ))}
        </ul>
        {clips.length === 0 ? <p className="text-sm text-muted">No clips shared this month.</p> : null}
      </section>

      <section aria-labelledby="sched-h">
        <h2 id="sched-h" className="mb-2 flex items-center gap-2 font-display text-base font-semibold">
          <CalendarDays className="size-4 text-muted" aria-hidden="true" /> Coming up
        </h2>
        <Card>
          <ul className="divide-y divide-line">
            {trip ? (
              <li className="px-3.5 py-2.5 text-sm">
                <span className="block font-medium text-ink">
                  Away trip: {trip.opponent}, {trip.venue}
                </span>
                <span className="block text-xs text-muted">
                  {fmtDateLong(trip.date)} · departure {trip.departTime}
                </span>
              </li>
            ) : null}
            {!trip && sessions.length === 0 ? <li className="px-3.5 py-4 text-sm text-muted">Nothing scheduled in the next 10 days.</li> : null}
            {sessions.map((s) => (
              <li key={s.id} className="px-3.5 py-2.5 text-sm">
                <span className="block text-ink">{s.title}</span>
                <span className="block text-xs text-muted">
                  {fmtDateLong(s.date)} · {s.time} · {s.location}
                </span>
              </li>
            ))}
          </ul>
        </Card>
      </section>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogTrigger asChild>
          <Button size="lg" className="no-print w-full">
            <MessageSquare /> Message coach
          </Button>
        </DialogTrigger>
        <DialogContent title={`Message ${coach}`} description={`About ${p.firstName}'s report. Coaches reply within two school days.`}>
          <Field label="Your message" htmlFor="coach-message">
            <Textarea id="coach-message" value={message} onChange={(e) => setMessage(e.target.value)} placeholder="Ask a question about the report or share something the coaches should know." rows={5} />
          </Field>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button disabled={message.trim().length === 0} onClick={send}>
              Send message
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
