"use client";

import Link from "next/link";
import { useState } from "react";
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { CalendarCheck, CheckCircle2, Info } from "lucide-react";
import type { Player, PreventionAlert, WellnessEntry } from "@/data/types";
import { fmtDate, isoIn } from "@/lib/dates";
import { playerById } from "@/lib/selectors";
import { useApp } from "@/lib/store";
import { cn } from "@/lib/utils";
import { NoAccess, Notice, PageHeader } from "@/components/common";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Label, Textarea } from "@/components/ui/input";

const QUESTIONS = [
  { key: "sleep", label: "Sleep quality", low: "Very poor", high: "Great" },
  { key: "soreness", label: "Soreness", low: "None", high: "Very sore" },
  { key: "energy", label: "Energy", low: "Flat", high: "Full of energy" },
  { key: "mood", label: "Mood", low: "Low", high: "Great" },
] as const;
type Key = (typeof QUESTIONS)[number]["key"];
type Values = Record<Key, number>;

const TOOLTIP_STYLE = { background: "#1c2a3d", border: "1px solid #2a3a50", borderRadius: 8, color: "#eef2f6", fontSize: 12 };
const AXIS = { fill: "#a3b1c2", fontSize: 11 };

/** Consecutive days with a check-in, counting back from today (or yesterday if today is not in yet). */
function streakOf(wellness: WellnessEntry[]): number {
  const days = new Set(wellness.map((w) => w.date));
  let offset = days.has(isoIn(0)) ? 0 : -1;
  let n = 0;
  while (days.has(isoIn(offset))) {
    n += 1;
    offset -= 1;
  }
  return n;
}

function CheckinForm({ me }: { me: Player }) {
  const { update } = useApp();
  const today = isoIn(0);
  const existing = me.wellness.find((w) => w.date === today);
  const [values, setValues] = useState<Values>({
    sleep: existing?.sleep ?? 4,
    soreness: existing?.soreness ?? 2,
    energy: existing?.energy ?? 4,
    mood: existing?.mood ?? 4,
  });
  const [note, setNote] = useState(existing?.note ?? "");
  const [done, setDone] = useState(false);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    update((d) => {
      const entry: WellnessEntry = { date: today, ...values, note: note.trim() || undefined };
      const flag = values.soreness >= 4 || values.sleep <= 2;
      const hasOpen = d.alerts.some((a) => a.playerId === me.id && a.reason === "wellnessTrend" && a.status === "open");
      const alert: PreventionAlert | null =
        flag && !hasOpen
          ? {
              id: `al-${me.id}-checkin-${d.alerts.length}`,
              playerId: me.id,
              reason: "wellnessTrend",
              detail: `Today's check-in: soreness ${values.soreness} of 5, sleep ${values.sleep} of 5, energy ${values.energy} of 5.`,
              suggestion: "Check in before training. Move to a modified session if soreness is still 4 or higher.",
              date: today,
              status: "open",
            }
          : null;
      return {
        ...d,
        players: d.players.map((p) =>
          p.id === me.id ? { ...p, wellness: [...p.wellness.filter((w) => w.date !== today), entry].sort((a, b) => (a.date < b.date ? -1 : 1)) } : p,
        ),
        alerts: alert ? [alert, ...d.alerts] : d.alerts,
        reminders: d.reminders.map((r) => (r.roles.includes("player") && r.playerId === me.id && r.href === "/checkin" ? { ...r, done: true } : r)),
      };
    });
    setDone(true);
  };

  if (done) {
    return (
      <Card>
        <CardContent className="flex flex-col items-center gap-3 py-8 text-center" role="status">
          <CheckCircle2 className="size-12 text-success" aria-hidden="true" />
          <h2 className="font-display text-xl font-semibold text-ink">Thanks, {me.firstName}. You are checked in.</h2>
          <p className="max-w-xs text-sm text-muted">
            {values.soreness >= 4 || values.sleep <= 2
              ? "Your performance coach will have a quick word before training to make sure today's session is right for you."
              : "Have a great session today."}
          </p>
          <Button variant="outline" onClick={() => setDone(false)}>
            Change my answers
          </Button>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardContent>
        <form onSubmit={submit} className="space-y-6">
          {QUESTIONS.map((q) => (
            <fieldset key={q.key}>
              <legend className="mb-2 font-display text-base font-semibold text-ink">{q.label}</legend>
              <div className="grid grid-cols-5 gap-2">
                {[1, 2, 3, 4, 5].map((n) => (
                  <label
                    key={n}
                    className={cn(
                      "flex h-14 cursor-pointer items-center justify-center rounded-xl border font-display text-xl font-semibold has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-accent",
                      values[q.key] === n ? "border-accent bg-accent text-bg" : "border-line bg-bg text-ink hover:bg-raised",
                    )}
                  >
                    <input
                      type="radio"
                      name={q.key}
                      value={n}
                      checked={values[q.key] === n}
                      onChange={() => setValues((v) => ({ ...v, [q.key]: n }))}
                      className="sr-only"
                      aria-label={`${q.label}: ${n} out of 5`}
                    />
                    {n}
                  </label>
                ))}
              </div>
              <div className="mt-1.5 flex justify-between text-xs text-muted">
                <span>1 = {q.low}</span>
                <span>5 = {q.high}</span>
              </div>
            </fieldset>
          ))}
          <div>
            <Label htmlFor="checkin-note">Anything we should know? (optional)</Label>
            <Textarea
              id="checkin-note"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="For example: late night for a school project, tight calf after yesterday."
              maxLength={240}
            />
          </div>
          <Button type="submit" size="lg" className="h-14 w-full text-base">
            Submit check-in
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}

export default function CheckinPage() {
  const { db, role } = useApp();
  const me = playerById(db, db.demoPlayerId);

  if (role !== "player") {
    return (
      <div className="mx-auto max-w-md space-y-4">
        <PageHeader title="Daily check-in" subtitle="This page belongs to the player." />
        <Notice tone="info" icon={<Info />}>
          Players complete a 20 second check-in on their phone each day. Switch View as to Player to try it. Staff see the results on Health and load.
        </Notice>
        <Button asChild variant="secondary">
          <Link href="/">Back to the dashboard</Link>
        </Button>
      </div>
    );
  }
  if (!me) return <NoAccess title="No player profile found" />;

  const streak = streakOf(me.wellness);
  const last7 = [...me.wellness].sort((a, b) => (a.date < b.date ? -1 : 1)).slice(-7);
  const trend = last7.map((w) => ({
    day: fmtDate(w.date, { weekday: "short" }),
    Sleep: w.sleep,
    Soreness: w.soreness,
    Energy: w.energy ?? null,
    Mood: w.mood,
  }));
  const series = [
    { key: "Sleep", color: "#8db4ff", dash: undefined },
    { key: "Soreness", color: "#ff7a3d", dash: "5 3" },
    { key: "Energy", color: "#2cc5b0", dash: "2 3" },
    { key: "Mood", color: "#B79CE0", dash: "8 3 2 3" },
  ] as const;

  return (
    <div className="mx-auto max-w-md space-y-4">
      <PageHeader title={`Hi ${me.firstName}`} subtitle="Daily check-in. Four taps, about 20 seconds." />

      <div className="flex items-center gap-3 rounded-xl border border-line bg-surface p-4">
        <span className="flex size-12 shrink-0 items-center justify-center rounded-full bg-accent/15 text-accent-text">
          <CalendarCheck className="size-6" aria-hidden="true" />
        </span>
        <div>
          <p className="font-display text-2xl font-semibold leading-tight text-ink">
            {streak} day{streak === 1 ? "" : "s"} in a row
          </p>
          <p className="text-xs text-muted">{streak >= 7 ? "A full week. Keep the streak going." : "Check in every day to build your streak."}</p>
        </div>
      </div>

      <CheckinForm key={me.id} me={me} />

      <Notice tone="teal" icon={<Info />}>
        Your coaches see a summary. Medical staff see the details.
      </Notice>

      <Card>
        <CardHeader>
          <div>
            <CardTitle>Your last 7 days</CardTitle>
            <CardDescription>Scale of 1 to 5. Only you and the staff looking after you can see this.</CardDescription>
          </div>
        </CardHeader>
        <CardContent>
          {trend.length === 0 ? (
            <p className="py-6 text-center text-sm text-muted">No check-ins yet. Submit your first one above to start your trend.</p>
          ) : (
            <>
              <div
                className="h-52"
                role="img"
                aria-label={`Your check-ins: ${last7.map((w) => `${fmtDate(w.date, { weekday: "short" })} sleep ${w.sleep}, soreness ${w.soreness}, mood ${w.mood}`).join("; ")}`}
              >
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={trend} margin={{ top: 8, right: 8, left: -28, bottom: 0 }}>
                    <CartesianGrid stroke="#2a3a50" vertical={false} />
                    <XAxis dataKey="day" tick={AXIS} axisLine={{ stroke: "#2a3a50" }} tickLine={false} />
                    <YAxis tick={AXIS} axisLine={false} tickLine={false} domain={[1, 5]} ticks={[1, 2, 3, 4, 5]} />
                    <Tooltip contentStyle={TOOLTIP_STYLE} />
                    {series.map((s) => (
                      <Line key={s.key} type="monotone" dataKey={s.key} stroke={s.color} strokeWidth={2} strokeDasharray={s.dash} dot={{ r: 2.5, fill: s.color }} connectNulls isAnimationActive={false} />
                    ))}
                  </LineChart>
                </ResponsiveContainer>
              </div>
              <ul className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted">
                {series.map((s) => (
                  <li key={s.key} className="flex items-center gap-1.5">
                    <svg width="22" height="6" aria-hidden="true">
                      <line x1="0" y1="3" x2="22" y2="3" stroke={s.color} strokeWidth="2" strokeDasharray={s.dash} />
                    </svg>
                    {s.key}
                  </li>
                ))}
              </ul>
            </>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
