"use client";

import { CalendarCheck, CheckCircle2, Clock, Mail, RotateCcw, Target } from "lucide-react";
import { KICKOFF_LINK } from "@/lib/contact";
import { fmtDate, startOfToday } from "@/lib/dates";
import { pilotTimeline, type PilotMilestoneKey } from "@/lib/pilot";
import { useApp } from "@/lib/store";
import { Kpi, Notice, PageHeader } from "@/components/common";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

const INCLUDED = [
  "Voice notes after every session, split into tagged observations per player",
  "Development plans with three focus areas, linked to the methodology",
  "Staff board and weekly training list for each player",
  "Calendar, session plans and one-tap attendance",
  "Health and load: growth tracking, prevention alerts and return to play",
  "Depth chart with live availability",
  "Monthly parent reports in plain language",
  "Setup, roster import and staff onboarding done with you",
];

const STAFF_TIME = [
  { role: "Head Coach", task: "Voice note after each session, approve the weekly list", time: "About 20 minutes" },
  { role: "Assistant Coach", task: "Voice notes and attendance", time: "About 15 minutes" },
  { role: "Performance Coach", task: "Review alerts, set load limits", time: "About 15 minutes" },
  { role: "Medical", task: "Log injuries, update return to play stages", time: "About 10 minutes" },
  { role: "Player Welfare and Education", task: "Review school status before travel", time: "About 15 minutes" },
  { role: "Academy Director", task: "Dashboard review and plan sign-off", time: "About 20 minutes" },
  { role: "Admin", task: "Consent and compliance follow-up", time: "About 15 minutes" },
];

const MEASURES = [
  { label: "Staff logging coverage", target: "80% or more", detail: "Players present at training with at least one note each week" },
  { label: "Plans up to date", target: "90%", detail: "Development plans reviewed in the last 30 days" },
  { label: "Parent report open rate", target: "70%", detail: "Monthly reports opened by families within a week" },
  { label: "Staff feedback score", target: "4 of 5", detail: "Short survey at week 5 and week 10" },
];

// Dates come from lib/pilot.ts, calculated from today's date.
const MILESTONES: { key: PilotMilestoneKey; title: string; detail: string }[] = [
  { key: "kickoff", title: "Kickoff", detail: "Agree scope, name a pilot lead on each side, confirm consent wording with the club." },
  { key: "setup", title: "Setup complete", detail: "Rosters for U15 and U16 loaded after parent consent. Staff accounts and roles in place." },
  { key: "week1", title: "Week 1: staff start logging", detail: "30 minute onboarding per staff group. First voice notes and attendance." },
  { key: "midpoint", title: "Week 5: mid-point review", detail: "Coverage numbers, first parent reports sent, staff survey. Adjust what is not working." },
  { key: "end", title: "Week 10: pilot ends", detail: "Final numbers against the success measures and staff feedback." },
  { key: "decision", title: "Decision meeting", detail: "Review results with the Academy Director and decide on a full academy rollout." },
];

export default function PilotPage() {
  const { resetDemo, toast } = useApp();
  const timeline = pilotTimeline(startOfToday());
  const kickoffDay = fmtDate(timeline.dates.kickoff, { weekday: "long", month: "short", day: "numeric" });
  const timelineNote = `${timeline.kickoffNextWeek ? `Dates assume a kickoff next week, on ${kickoffDay}.` : `Dates assume a kickoff on ${kickoffDay}, after the holiday break.`}${
    timeline.holidayAdjusted ? " The Dec 24 to Jan 1 holiday week is not counted as a pilot week." : ""
  }`;
  return (
    <div className="mx-auto max-w-5xl space-y-5">
      <PageHeader title="Pilot plan" subtitle="The next step: a 10 week pilot with two age groups and clear success measures." />

      <div data-tour="pilot-scope" className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Kpi label="Age groups" value="U15 and U16" hint="Two squads, about 50 players" tone="accent" />
        <Kpi label="Length" value="10 weeks" hint="One full training block" />
        <Kpi label="Staff involved" value="About 12" hint="Coaches, performance, medical, education, admin" />
        <Kpi label="Main measure" value="80%" hint="Staff logging coverage or better" tone="teal" />
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <div>
              <CardTitle>What is included</CardTitle>
              <CardDescription>Everything shown in this demo, running on the real U15 and U16 squads.</CardDescription>
            </div>
          </CardHeader>
          <CardContent>
            <ul className="space-y-2">
              {INCLUDED.map((item) => (
                <li key={item} className="flex items-start gap-2 text-sm text-ink">
                  <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-success" aria-hidden="true" />
                  {item}
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <div>
              <CardTitle className="flex items-center gap-2">
                <Target className="size-4 text-accent-text" aria-hidden="true" /> Success measures
              </CardTitle>
              <CardDescription>Agreed at kickoff and reported every week.</CardDescription>
            </div>
          </CardHeader>
          <CardContent>
            <ul className="divide-y divide-line">
              {MEASURES.map((m) => (
                <li key={m.label} className="flex items-start justify-between gap-3 py-2.5 first:pt-0 last:pb-0">
                  <div>
                    <p className="text-sm font-medium text-ink">{m.label}</p>
                    <p className="text-xs text-muted">{m.detail}</p>
                  </div>
                  <Badge tone="teal">{m.target}</Badge>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <div>
            <CardTitle className="flex items-center gap-2">
              <Clock className="size-4 text-accent-text" aria-hidden="true" /> Weekly staff time required
            </CardTitle>
            <CardDescription>Estimates per person per week. Voice notes replace typing, so most of this happens on the walk back from the field.</CardDescription>
          </div>
        </CardHeader>
        <div className="overflow-x-auto">
          <table className="tbl">
            <thead>
              <tr>
                <th scope="col">Role</th>
                <th scope="col">What they do</th>
                <th scope="col">Time per week</th>
              </tr>
            </thead>
            <tbody>
              {STAFF_TIME.map((s) => (
                <tr key={s.role}>
                  <td className="whitespace-nowrap font-medium text-ink">{s.role}</td>
                  <td className="min-w-56">{s.task}</td>
                  <td className="whitespace-nowrap">{s.time}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      <Card>
        <CardHeader>
          <div>
            <CardTitle className="flex items-center gap-2">
              <CalendarCheck className="size-4 text-accent-text" aria-hidden="true" /> Timeline and milestones
            </CardTitle>
            <CardDescription>{timelineNote}</CardDescription>
          </div>
        </CardHeader>
        <CardContent>
          <ol className="relative space-y-4 border-l border-line pl-5">
            {MILESTONES.map((m, i) => (
              <li key={m.title} className="relative">
                <span aria-hidden="true" className={`absolute -left-[26px] top-1 size-3 rounded-full border-2 border-bg ${i === 0 ? "bg-accent" : "bg-teal"}`} />
                <p className="text-xs font-semibold uppercase tracking-wider text-muted">{fmtDate(timeline.dates[m.key], { weekday: "short", month: "short", day: "numeric" })}</p>
                <p className="font-display text-[15px] font-semibold text-ink">{m.title}</p>
                <p className="text-sm text-muted">{m.detail}</p>
              </li>
            ))}
          </ol>
        </CardContent>
      </Card>

      <Notice tone="info">
        Real player data is only loaded after parent consent and club approval. The club owns its data and Promesa processes it on the club&apos;s behalf.
      </Notice>

      <div data-tour="pilot-next" className="flex flex-col items-start gap-3 rounded-xl border border-accent/50 bg-surface p-5 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="font-display text-lg font-semibold text-ink">Ready for the next step?</h2>
          <p className="text-sm text-muted">A 30 minute kickoff call is all it takes to set the dates and the pilot leads.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button asChild size="lg">
            <a href={KICKOFF_LINK} target="_blank" rel="noopener noreferrer">
              <Mail /> Schedule a kickoff
            </a>
          </Button>
          <Button
            variant="outline"
            size="lg"
            onClick={() => {
              resetDemo();
              toast("Demo reset to the seeded state.", "info");
            }}
          >
            <RotateCcw /> Reset demo
          </Button>
        </div>
      </div>
    </div>
  );
}
