"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { BellRing, CalendarClock, Download, Send, Settings } from "lucide-react";
import { Empty, Notice, PageHeader, ProgressBar } from "@/components/common";
import { Badge, type Tone } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Field, Select } from "@/components/ui/input";
import type { ComplianceGroup, ComplianceItem, ComplianceStatus } from "@/data/types";
import { daysUntil18, fmtDate, isoIn, relDay } from "@/lib/dates";
import { can } from "@/lib/permissions";
import { complianceRate } from "@/lib/selectors";
import { useApp } from "@/lib/store";
import { downloadFile, toCsv } from "@/lib/utils";

const GROUPS: { key: ComplianceGroup; label: string }[] = [
  { key: "players", label: "Players" },
  { key: "parents", label: "Parents" },
  { key: "staff", label: "Coaches and staff" },
];
const STATUS: Record<ComplianceStatus, { label: string; tone: Tone }> = {
  complete: { label: "Complete", tone: "success" },
  dueSoon: { label: "Due soon", tone: "warning" },
  overdue: { label: "Overdue", tone: "danger" },
  upcoming: { label: "Auto-assigns at 18", tone: "info" },
};

export default function CompliancePage() {
  const { db, update, role, team, toast } = useApp();
  const [group, setGroup] = useState<ComplianceGroup | "all">("all");
  const manage = can(role, "manageCompliance");
  const reqById = useMemo(() => new Map(db.requirements.map((r) => [r.id, r])), [db.requirements]);

  const items = useMemo(
    () => db.complianceItems.filter((c) => reqById.has(c.requirementId) && (team === "All" || c.group === "staff" || c.team === team)),
    [db.complianceItems, reqById, team],
  );
  const open = items
    .filter((c) => (c.status === "overdue" || c.status === "dueSoon") && (group === "all" || c.group === group))
    .sort((a, b) => Number(b.status === "overdue") - Number(a.status === "overdue") || (a.due < b.due ? -1 : 1));
  const overdue = open.filter((c) => c.status === "overdue");
  const turning18 = db.players
    .filter((p) => team === "All" || p.team === team)
    .map((p) => ({ p, days: daysUntil18(p.birthDate) }))
    .filter((x) => x.days > 0 && x.days <= 60)
    .sort((a, b) => a.days - b.days);

  const remind = (ids: string[], label: string) => {
    const set = new Set(ids);
    update((d) => ({ ...d, complianceItems: d.complianceItems.map((c) => (set.has(c.id) ? { ...c, reminded: true } : c)) }));
    toast(label);
  };

  const exportCsv = () => {
    const rows: (string | number)[][] = [
      ["Group", "Subject", "Team", "Requirement", "Status", "Due", "Blocks", "Reminder sent"],
      ...items.map((c: ComplianceItem) => {
        const r = reqById.get(c.requirementId)!;
        return [GROUPS.find((g) => g.key === c.group)!.label, c.subjectName, c.team ?? "", r.name, STATUS[c.status].label, c.due, r.blocks.join(" / ") || "Nothing", c.reminded ? "Yes" : "No"];
      }),
    ];
    downloadFile(`promesa-compliance-audit-${isoIn(0)}.csv`, toCsv(rows));
    toast("Audit report downloaded.");
  };

  return (
    <div>
      <PageHeader
        title="Compliance"
        subtitle={`${team === "All" ? "All teams" : team} · players, parents, coaches and staff`}
        actions={
          <>
            <Button variant="secondary" onClick={exportCsv}>
              <Download /> Export audit report
            </Button>
            {manage ? (
              <Button
                disabled={overdue.every((c) => c.reminded)}
                onClick={() => remind(overdue.map((c) => c.id), `Reminders sent for ${overdue.length} overdue items.`)}
              >
                <BellRing /> Remind all overdue
              </Button>
            ) : null}
          </>
        }
      />

      {turning18.length ? (
        <div className="mb-4">
          <Notice tone="info" icon={<CalendarClock />}>
            <p className="font-medium">
              {turning18.length} {turning18.length === 1 ? "player turns" : "players turn"} 18 in the next 60 days
            </p>
            <p className="text-muted">
              {turning18.map((x) => `${x.p.name} (${x.p.team}, in ${x.days} days)`).join(" · ")}. SafeSport Core is assigned automatically on the 18th birthday, then renews every year.
            </p>
          </Notice>
        </div>
      ) : null}

      <div className="mb-5 grid gap-3 md:grid-cols-3">
        {GROUPS.map((g) => {
          const gi = items.filter((c) => c.group === g.key);
          const rate = complianceRate(gi);
          const n = (s: ComplianceStatus) => gi.filter((c) => c.status === s).length;
          return (
            <Card key={g.key}>
              <CardContent>
                <div className="flex items-center justify-between">
                  <h2 className="font-display text-[15px] font-semibold">{g.label}</h2>
                  <span className="font-display text-2xl font-semibold text-ink">{rate}%</span>
                </div>
                <ProgressBar value={rate} label={`${g.label} completion rate`} tone={rate >= 95 ? "teal" : "accent"} className="mt-2" />
                <div className="mt-3 flex flex-wrap gap-1.5">
                  <Badge tone="success">{n("complete")} complete</Badge>
                  <Badge tone="warning">{n("dueSoon")} due soon</Badge>
                  <Badge tone="danger">{n("overdue")} overdue</Badge>
                  {n("upcoming") ? <Badge tone="info">{n("upcoming")} upcoming</Badge> : null}
                </div>
                <p className="mt-2 text-xs text-muted">{gi.length} items tracked across {db.requirements.filter((r) => r.group === g.key).length} requirements</p>
              </CardContent>
            </Card>
          );
        })}
      </div>

      <Card className="mb-5">
        <CardHeader>
          <div>
            <CardTitle>Overdue and due soon</CardTitle>
            <CardDescription>
              {overdue.length} overdue, {open.length - overdue.length} due in the next 30 days
            </CardDescription>
          </div>
          <Field label="Group" htmlFor="comp-group" className="w-44">
            <Select id="comp-group" value={group} onChange={(e) => setGroup(e.target.value as ComplianceGroup | "all")}>
              <option value="all">All groups</option>
              {GROUPS.map((g) => (
                <option key={g.key} value={g.key}>
                  {g.label}
                </option>
              ))}
            </Select>
          </Field>
        </CardHeader>
        <div className="relative max-h-[560px] overflow-auto">
          <table className="tbl">
            <thead>
              <tr>
                <th>Who</th>
                <th>Team</th>
                <th>Requirement</th>
                <th>Status</th>
                <th>Due</th>
                <th>Blocks</th>
                <th>
                  <span className="sr-only">Actions</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {open.map((c) => {
                const r = reqById.get(c.requirementId)!;
                return (
                  <tr key={c.id}>
                    <td className="font-medium text-ink">{c.subjectName}</td>
                    <td>{c.team ?? "Staff"}</td>
                    <td>
                      {r.name} {r.encouraged ? <Badge className="ml-1">Encouraged</Badge> : null}
                    </td>
                    <td>
                      <Badge tone={STATUS[c.status].tone}>{STATUS[c.status].label}</Badge>
                    </td>
                    <td className="whitespace-nowrap">
                      {fmtDate(c.due)} <span className="text-xs text-muted">({relDay(c.due)})</span>
                    </td>
                    <td>
                      {r.blocks.length ? (
                        <span className="flex flex-wrap gap-1">
                          {r.blocks.map((b) => (
                            <Badge key={b} tone={c.status === "overdue" ? "danger" : "neutral"}>
                              {b[0].toUpperCase() + b.slice(1)}
                            </Badge>
                          ))}
                        </span>
                      ) : (
                        <span className="text-xs text-muted">Nothing</span>
                      )}
                    </td>
                    <td className="text-right">
                      {c.reminded ? (
                        <Badge tone="teal">Reminder sent</Badge>
                      ) : manage ? (
                        <Button size="sm" variant="outline" onClick={() => remind([c.id], `Reminder sent to ${c.subjectName}.`)}>
                          <Send /> Send reminder
                        </Button>
                      ) : null}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          {open.length === 0 ? <Empty>
              No open compliance items.{" "}
              {group !== "all" ? (
                <button type="button" className="font-medium text-accent-text hover:underline" onClick={() => setGroup("all")}>
                  Show all groups
                </button>
              ) : (
                <Link href="/settings#requirements" className="font-medium text-accent-text hover:underline">
                  Review requirement rules
                </Link>
              )}
            </Empty> : null}
        </div>
      </Card>

      <Card>
        <CardHeader>
          <div>
            <CardTitle>Requirements</CardTitle>
            <CardDescription>Rules decide who each item applies to, how often it renews and what it blocks.</CardDescription>
          </div>
          <Button asChild variant="secondary" size="sm">
            <Link href="/settings#requirements">
              <Settings /> {can(role, "editRequirements") ? "Edit rules in Settings" : "View rules in Settings"}
            </Link>
          </Button>
        </CardHeader>
        <div className="overflow-x-auto">
          <table className="tbl">
            <thead>
              <tr>
                <th>Requirement</th>
                <th>Group</th>
                <th>Applies to</th>
                <th>Renewal</th>
                <th>Blocks</th>
                <th>Complete</th>
              </tr>
            </thead>
            <tbody>
              {db.requirements.map((r) => {
                const ri = items.filter((c) => c.requirementId === r.id);
                return (
                  <tr key={r.id}>
                    <td className="font-medium text-ink">
                      {r.name} {r.encouraged ? <Badge className="ml-1">Encouraged</Badge> : null}
                    </td>
                    <td>{GROUPS.find((g) => g.key === r.group)?.label}</td>
                    <td className="max-w-xs text-muted">{r.appliesTo}</td>
                    <td className="whitespace-nowrap">{r.renewalMonths ? `Every ${r.renewalMonths} months` : "One time"}</td>
                    <td>{r.blocks.length ? r.blocks.join(", ") : "Nothing"}</td>
                    <td className="tabular-nums">{ri.length ? `${complianceRate(ri)}%` : "No items"}</td>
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
