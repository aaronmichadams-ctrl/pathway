"use client";

import { useMemo, useState } from "react";
import { CalendarDays, ChevronLeft, ChevronRight, GraduationCap } from "lucide-react";
import { TEAMS, type Session } from "@/data/types";
import { addDays, fmtDate, parseIso, startOfToday, toIso } from "@/lib/dates";
import { attendanceStatus, squadOf } from "@/lib/selectors";
import { useApp } from "@/lib/store";
import { cn } from "@/lib/utils";
import { PageHeader } from "@/components/common";
import { SessionDrawer } from "@/components/calendar/SessionDrawer";
import { CALENDAR_KINDS, SESSION_TYPE, timeToMinutes } from "@/components/calendar/types";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";

const DAY_NAMES = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"] as const;
// Sessions are seeded for four weeks back and ten days ahead.
const MIN_WEEK = -4;
const MAX_WEEK = 1;

export default function CalendarPage() {
  const { db, team } = useApp();
  const [week, setWeek] = useState(0);
  const [openId, setOpenId] = useState<string | null>(null);

  const days = useMemo(() => {
    const today = startOfToday();
    const monday = addDays(today, -((today.getDay() + 6) % 7) + week * 7);
    return DAY_NAMES.map((name, i) => ({ name, iso: toIso(addDays(monday, i)) }));
  }, [week]);

  const teams = team === "All" ? TEAMS : [team];
  const showTeam = teams.length > 1;
  const inWeek = db.sessions.filter((s) => teams.includes(s.team) && s.date >= days[0].iso && s.date <= days[6].iso);
  const today = db.generatedFor;

  const attendanceNote = (s: Session) => {
    if (s.date > today || (s.type !== "training" && s.type !== "match" && s.type !== "gym")) return null;
    const squad = squadOf(db, s.team);
    const here = squad.filter((p) => {
      const st = attendanceStatus(db, s, p);
      return st === "present" || st === "late";
    }).length;
    return `${here} of ${squad.length} present`;
  };

  return (
    <>
      <PageHeader
        title="Calendar"
        subtitle={`${team === "All" ? "All teams" : team} · training, matches, school, gym, recovery and travel`}
        actions={
          <>
            <Button variant="outline" size="icon" aria-label="Previous week" disabled={week <= MIN_WEEK} onClick={() => setWeek((w) => w - 1)}>
              <ChevronLeft />
            </Button>
            <Button variant="outline" size="sm" disabled={week === 0} onClick={() => setWeek(0)}>
              <CalendarDays /> Today
            </Button>
            <Button variant="outline" size="icon" aria-label="Next week" disabled={week >= MAX_WEEK} onClick={() => setWeek((w) => w + 1)}>
              <ChevronRight />
            </Button>
          </>
        }
      />

      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-display text-base font-semibold text-ink" aria-live="polite">
          Week of {fmtDate(days[0].iso, { month: "long", day: "numeric" })} to {fmtDate(days[6].iso, { month: "long", day: "numeric" })}
        </h2>
        <ul className="flex flex-wrap gap-1.5" aria-label="Legend">
          {CALENDAR_KINDS.map((k) => (
            <li key={k}>
              <Badge tone={SESSION_TYPE[k].tone} className={cn("border-l-4", SESSION_TYPE[k].bar)}>
                {SESSION_TYPE[k].label}
              </Badge>
            </li>
          ))}
        </ul>
      </div>

      {inWeek.length === 0 ? (
        <Card className="mb-3">
          <CardContent className="py-8 text-center">
            <p className="text-sm text-muted">No sessions scheduled for this week.</p>
            <Button variant="outline" size="sm" className="mt-3" onClick={() => setWeek(0)}>
              Back to this week
            </Button>
          </CardContent>
        </Card>
      ) : null}

      <div className="grid grid-cols-1 gap-2 lg:grid-cols-7">
        {days.map((d) => {
          const isToday = d.iso === today;
          const weekday = parseIso(d.iso).getDay();
          const sessions = inWeek.filter((s) => s.date === d.iso).sort((a, b) => timeToMinutes(a.time) - timeToMinutes(b.time) || a.team.localeCompare(b.team));
          const classes = db.timetable.filter((t) => t.day === d.name && t.kind === "class");
          const hasSchool = weekday >= 1 && weekday <= 5 && classes.length > 0;
          return (
            <section key={d.iso} aria-label={fmtDate(d.iso, { weekday: "long", month: "long", day: "numeric" })} className={cn("min-w-0 rounded-xl border bg-surface", isToday ? "border-accent/70" : "border-line")}>
              <header className="flex items-baseline justify-between gap-2 border-b border-line px-2.5 py-2">
                <span className="font-display text-sm font-semibold text-ink">
                  {d.name} <span className="font-sans font-normal text-muted">{fmtDate(d.iso)}</span>
                </span>
                {isToday ? <Badge tone="accent">Today</Badge> : null}
              </header>
              <ul className="space-y-1.5 p-1.5">
                {hasSchool ? (
                  <li className={cn("rounded-lg border border-l-4 border-line bg-bg px-2 py-1.5", SESSION_TYPE.school.bar)}>
                    <span className="flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wider text-muted">
                      <GraduationCap className="size-3.5" aria-hidden="true" /> School
                    </span>
                    <span className="block text-xs text-ink">
                      {classes[0].time} to 3:00 PM · {classes.length} classes
                    </span>
                  </li>
                ) : null}
                {sessions.map((s) => {
                  const t = SESSION_TYPE[s.type];
                  const att = attendanceNote(s);
                  return (
                    <li key={s.id}>
                      <button
                        type="button"
                        onClick={() => setOpenId(s.id)}
                        className={cn("block min-h-11 w-full rounded-lg border border-l-4 border-line bg-raised px-2 py-1.5 text-left hover:bg-[#243244]", t.bar)}
                      >
                        <span className="flex flex-wrap items-center gap-x-1.5 text-[11px] font-semibold uppercase tracking-wider text-muted">
                          {t.label}
                          {showTeam ? <span className="rounded bg-bg px-1 text-ink">{s.team}</span> : null}
                          <span className="font-normal normal-case tracking-normal">{s.time}</span>
                        </span>
                        <span className="block text-[13px] leading-snug text-ink">{s.title.replace(/^(Training|Gym|Travel day): /, "")}</span>
                        {att ? <span className="block text-[11px] text-muted">{att}</span> : null}
                      </button>
                    </li>
                  );
                })}
                {!hasSchool && sessions.length === 0 ? <li className="px-2 py-3 text-center text-xs text-muted">Rest day</li> : null}
              </ul>
            </section>
          );
        })}
      </div>

      <SessionDrawer sessionId={openId} onClose={() => setOpenId(null)} />
    </>
  );
}
