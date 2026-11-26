"use client";

import { useState } from "react";
import { fmtDateLong, isoIn } from "@/lib/dates";
import { playerById } from "@/lib/selectors";
import { useApp } from "@/lib/store";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { NoAccess, PageHeader } from "@/components/common";

const QUESTIONS = [
  { key: "sleep", label: "Sleep", low: "Very poor", high: "Great" },
  { key: "soreness", label: "Soreness", low: "None", high: "Very sore" },
  { key: "mood", label: "Mood", low: "Low", high: "Great" },
] as const;
type Key = (typeof QUESTIONS)[number]["key"];

export default function WellnessPage() {
  const { db, update, toast } = useApp();
  const me = playerById(db, db.demoPlayerId);
  const [values, setValues] = useState<Record<Key, number>>({ sleep: 4, soreness: 2, mood: 4 });
  if (!me) return <NoAccess title="No player profile found" />;

  const save = () => {
    const today = isoIn(0);
    update((d) => ({
      ...d,
      players: d.players.map((p) =>
        p.id === me.id ? { ...p, wellness: [...p.wellness.filter((w) => w.date !== today), { date: today, ...values }] } : p,
      ),
    }));
    toast("Check-in saved. Your performance coach can see it before training.");
  };

  return (
    <div className="mx-auto max-w-md">
      <PageHeader title="Wellness check-in" subtitle="Three quick answers before training. Scale of 1 to 5." />
      <Card>
        <CardContent className="space-y-5">
          {QUESTIONS.map((q) => (
            <fieldset key={q.key}>
              <legend className="mb-2 text-sm font-medium text-ink">{q.label}</legend>
              <div className="flex gap-2">
                {[1, 2, 3, 4, 5].map((n) => (
                  <label
                    key={n}
                    className={cn(
                      "flex h-11 flex-1 cursor-pointer items-center justify-center rounded-lg border font-display text-base font-semibold has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-accent",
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
                      aria-label={`${q.label} ${n} out of 5`}
                    />
                    {n}
                  </label>
                ))}
              </div>
              <div className="mt-1 flex justify-between text-[11px] text-muted">
                <span>1 · {q.low}</span>
                <span>5 · {q.high}</span>
              </div>
            </fieldset>
          ))}
          <Button size="lg" className="w-full" onClick={save}>
            Save check-in
          </Button>
        </CardContent>
      </Card>

      <Card className="mt-5">
        <CardHeader>
          <CardTitle>Last 7 days</CardTitle>
        </CardHeader>
        <div className="overflow-x-auto">
          <table className="tbl">
            <thead>
              <tr>
                <th>Day</th>
                <th>Sleep</th>
                <th>Soreness</th>
                <th>Mood</th>
              </tr>
            </thead>
            <tbody>
              {[...me.wellness]
                .slice(-7)
                .reverse()
                .map((w) => (
                  <tr key={w.date}>
                    <td className="whitespace-nowrap">{fmtDateLong(w.date)}</td>
                    <td>{w.sleep} of 5</td>
                    <td>{w.soreness >= 4 ? <span className="font-semibold text-warning">{w.soreness} of 5 (high)</span> : `${w.soreness} of 5`}</td>
                    <td>{w.mood} of 5</td>
                  </tr>
                ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
