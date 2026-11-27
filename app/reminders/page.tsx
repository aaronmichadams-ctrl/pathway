"use client";

import Link from "next/link";
import { Check, Undo2 } from "lucide-react";
import { REMINDER_LABEL, type ReminderType } from "@/data/types";
import { fmtDate, relDay } from "@/lib/dates";
import { ROLE_BY_KEY } from "@/lib/permissions";
import { presentThisWeek, remindersFor } from "@/lib/selectors";
import { useApp } from "@/lib/store";
import { pct } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Switch } from "@/components/ui/switch";
import { Empty, PageHeader, ProgressBar } from "@/components/common";

const TYPES = Object.keys(REMINDER_LABEL) as ReminderType[];

export default function RemindersPage() {
  const { db, role, reminderSettings, setReminderSetting, teamLock, visiblePlayers, update, toast } = useApp();
  const items = remindersFor(db, role, reminderSettings, teamLock);
  const open = items.filter((r) => !r.done);
  // Only players who were present at a session this week count as needing a note.
  const present = visiblePlayers.filter((p) => presentThisWeek(db, p));
  const logged = present.filter((p) => p.lastLoggedDaysAgo <= 7).length;
  const showCoverage = ["director", "headCoach", "assistantCoach", "gkCoach", "idp"].includes(role) && visiblePlayers.length > 0;
  const setDone = (id: string, done: boolean) => {
    update((d) => ({ ...d, reminders: d.reminders.map((r) => (r.id === id ? { ...r, done } : r)) }));
    if (done) toast("Reminder marked done");
  };

  return (
    <>
      <PageHeader title="Reminders" subtitle={`${ROLE_BY_KEY[role].label} queue · ${open.length} open. Each role sees only its own reminders.`} />
      <div className="grid gap-5 lg:grid-cols-3">
        <div className="space-y-5 lg:col-span-2">
          {showCoverage ? (
            <Card>
              <CardContent>
                <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                  <span className="font-display text-[15px] font-semibold">
                    {present.length === 0 ? "No players were present at a session this week" : `Logged ${logged} of ${present.length} players this week`}
                  </span>
                  <span className="text-sm text-muted">{present.length ? `${pct(logged, present.length)}% coverage` : "Nothing to log"}</span>
                </div>
                <ProgressBar value={present.length ? pct(logged, present.length) : 100} label="Logging coverage this week" />
                <p className="mt-2 text-xs text-muted">
                  {present.length > 0 && logged === present.length
                    ? "All players logged this week. Nice work. "
                    : "Only players who were present at a session count. A player is logged with one observation in the last 7 days. "}
                  <Link href="/log" className="font-medium text-accent-text hover:underline">
                    Record a voice note
                  </Link>
                </p>
              </CardContent>
            </Card>
          ) : null}

          {items.length === 0 ? (
            <Card>
              <Empty>
                No open reminders for this role. Reminder types that are switched off stay hidden.{" "}
                <Link href="/" className="font-medium text-accent-text hover:underline">
                  Back to the dashboard
                </Link>
              </Empty>
            </Card>
          ) : null}

          {TYPES.map((t) => {
            const group = items.filter((r) => r.type === t);
            if (group.length === 0) return null;
            return (
              <Card key={t}>
                <CardHeader>
                  <CardTitle>{REMINDER_LABEL[t]}</CardTitle>
                  <span className="text-xs text-muted">{group.filter((r) => !r.done).length} open</span>
                </CardHeader>
                <ul className="divide-y divide-line">
                  {group.map((r) => (
                    <li key={r.id} className="flex flex-wrap items-center gap-3 px-4 py-2.5">
                      <div className="min-w-0 flex-1">
                        <Link href={r.href} className={`block text-sm font-medium hover:underline ${r.done ? "text-muted line-through" : "text-ink"}`}>
                          {r.title}
                        </Link>
                        <span className="block text-xs text-muted">{r.detail}</span>
                      </div>
                      {r.team ? <Badge>{r.team}</Badge> : null}
                      <span className="whitespace-nowrap text-xs text-muted">
                        {relDay(r.due)} · {fmtDate(r.due)}
                      </span>
                      {r.done ? (
                        <Button size="sm" variant="ghost" onClick={() => setDone(r.id, false)}>
                          <Undo2 /> Reopen
                        </Button>
                      ) : (
                        <Button size="sm" variant="secondary" onClick={() => setDone(r.id, true)}>
                          <Check /> Done
                        </Button>
                      )}
                    </li>
                  ))}
                </ul>
              </Card>
            );
          })}
        </div>

        <Card className="h-fit">
          <CardHeader>
            <div>
              <CardTitle>Reminder settings</CardTitle>
              <CardDescription>Switch reminder types on or off for this session.</CardDescription>
            </div>
          </CardHeader>
          <ul className="divide-y divide-line">
            {TYPES.map((t) => (
              <li key={t} className="flex items-center justify-between gap-3 px-4 py-3">
                <label htmlFor={`rem-${t}`} className="text-sm text-ink">
                  {REMINDER_LABEL[t]}
                </label>
                <Switch id={`rem-${t}`} checked={reminderSettings[t]} onCheckedChange={(on) => setReminderSetting(t, on)} />
              </li>
            ))}
          </ul>
        </Card>
      </div>
    </>
  );
}
