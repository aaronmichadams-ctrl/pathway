"use client";

import Link from "next/link";
import { ArrowRight, Lock, Plus, Rocket, RotateCcw, ShieldCheck, Trash2, Upload } from "lucide-react";
import { Avatar, Notice, PageHeader } from "@/components/common";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Select } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { REMINDER_LABEL, type Blocks, type ComplianceGroup, type ReminderType, type Requirement, type StaffGroup } from "@/data/types";
import { can, ROLES } from "@/lib/permissions";
import { useApp } from "@/lib/store";
import { cn } from "@/lib/utils";

const GROUP_LABEL: Record<ComplianceGroup, string> = { players: "Players", parents: "Parents", staff: "Coaches and staff" };
const BLOCKS: Blocks[] = ["travel", "training", "match"];
const STAFF_GROUPS: StaffGroup[] = ["Administration", "Coaching", "Goalkeeping", "Performance", "Medical", "Scouting", "Support"];

export default function SettingsPage() {
  const { db, update, role, reminderSettings, setReminderSetting, toast, resetDemo } = useApp();
  const edit = can(role, "editRequirements");

  const patch = (id: string, p: Partial<Requirement>) =>
    update((d) => ({ ...d, requirements: d.requirements.map((r) => (r.id === id ? { ...r, ...p } : r)) }));
  const toggleBlock = (r: Requirement, b: Blocks) => patch(r.id, { blocks: r.blocks.includes(b) ? r.blocks.filter((x) => x !== b) : [...r.blocks, b] });
  const addRule = () => {
    const id = `custom-${Date.now()}`;
    update((d) => ({
      ...d,
      requirements: [...d.requirements, { id, name: "New requirement", group: "players", appliesTo: "All players", ageCondition: "all", renewalMonths: 12, blocks: [] }],
    }));
    toast("Rule added. Items are assigned when the rule is saved in a live system.", "info");
  };
  const removeRule = (r: Requirement) => {
    update((d) => ({ ...d, requirements: d.requirements.filter((x) => x.id !== r.id) }));
    toast(`Removed rule: ${r.name}.`, "info");
  };

  return (
    <div>
      <PageHeader title="Settings" subtitle="Reminders, compliance rules, roles and staff" />

      <div className="mb-5 grid gap-3 md:grid-cols-3">
        <Card>
          <CardContent className="flex h-full flex-col gap-3">
            <div>
              <h2 className="flex items-center gap-2 font-display text-[15px] font-semibold text-ink">
                <RotateCcw className="size-4 text-accent-text" aria-hidden="true" /> Reset demo
              </h2>
              <p className="mt-1 text-sm text-muted">Restore the seeded state: notes, approvals, alerts, attendance and the role switcher.</p>
            </div>
            <Button
              variant="secondary"
              className="mt-auto self-start"
              onClick={() => {
                resetDemo();
                toast("Demo reset to the seeded state.", "info");
              }}
            >
              <RotateCcw /> Reset demo
            </Button>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="flex h-full flex-col gap-3">
            <div>
              <h2 className="flex items-center gap-2 font-display text-[15px] font-semibold text-ink">
                <ShieldCheck className="size-4 text-accent-text" aria-hidden="true" /> Privacy and data
              </h2>
              <p className="mt-1 text-sm text-muted">Who sees what, what parents sign, who owns the data, and how to export or delete it.</p>
            </div>
            <Link href="/privacy" className="mt-auto inline-flex items-center gap-1 text-sm font-medium text-accent-text hover:underline">
              Open Privacy and data <ArrowRight className="size-3.5" aria-hidden="true" />
            </Link>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="flex h-full flex-col gap-3">
            <div>
              <h2 className="flex items-center gap-2 font-display text-[15px] font-semibold text-ink">
                <Rocket className="size-4 text-accent-text" aria-hidden="true" /> Pilot plan
              </h2>
              <p className="mt-1 text-sm text-muted">U15 and U16 for 10 weeks: scope, staff time, success measures and timeline.</p>
            </div>
            <Link href="/pilot" className="mt-auto inline-flex items-center gap-1 text-sm font-medium text-accent-text hover:underline">
              Open the pilot plan <ArrowRight className="size-3.5" aria-hidden="true" />
            </Link>
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-5 xl:grid-cols-2">
        <Card>
          <CardHeader>
            <div>
              <CardTitle>Reminders</CardTitle>
              <CardDescription>Choose which reminder types reach your queue and the bell.</CardDescription>
            </div>
          </CardHeader>
          <ul className="divide-y divide-line">
            {(Object.keys(REMINDER_LABEL) as ReminderType[]).map((t) => (
              <li key={t} className="flex items-center justify-between gap-3 px-4 py-2.5">
                <label htmlFor={`rem-${t}`} className="text-sm text-ink">
                  {REMINDER_LABEL[t]}
                </label>
                <Switch id={`rem-${t}`} checked={reminderSettings[t]} onCheckedChange={(on) => setReminderSetting(t, on)} />
              </li>
            ))}
          </ul>
        </Card>

        <div className="space-y-5">
          {can(role, "importRoster") ? (
            <Card>
              <CardContent className="flex flex-wrap items-center gap-3">
                <span className="flex size-10 items-center justify-center rounded-lg bg-raised text-accent-text" aria-hidden="true">
                  <Upload className="size-5" />
                </span>
                <div className="min-w-0 flex-1">
                  <h2 className="font-display text-[15px] font-semibold">Roster import</h2>
                  <p className="text-sm text-muted">
                    {db.importedRoster ? "An imported roster is active in this browser." : "Load a real roster from CSV for the pilot. It stays in this browser."}
                  </p>
                </div>
                <Button asChild>
                  <Link href="/settings/import">
                    Open import <ArrowRight />
                  </Link>
                </Button>
              </CardContent>
            </Card>
          ) : null}
          <Notice tone="teal" icon={<ShieldCheck />}>
            <p className="font-medium">Data privacy</p>
            <p className="text-muted">
              This demo runs on fictional players and sample data only. Nothing is sent to a server. Real player data needs parent consent and club approval before it is
              loaded, and it is never stored in the code repository. Staff names and titles come from the public academy staff page.
            </p>
          </Notice>
        </div>
      </div>

      <Card className="mt-5" id="requirements">
        <CardHeader>
          <div>
            <CardTitle>Compliance requirement rules</CardTitle>
            <CardDescription>Each rule sets who it applies to, how often it renews and what an overdue item blocks.</CardDescription>
          </div>
          {edit ? (
            <Button size="sm" onClick={addRule}>
              <Plus /> Add rule
            </Button>
          ) : (
            <Badge>
              <Lock /> Read only for this role
            </Badge>
          )}
        </CardHeader>
        <div className="overflow-x-auto">
          <table className="tbl">
            <thead>
              <tr>
                <th>Name</th>
                <th>Group</th>
                <th>Applies to</th>
                <th>Age condition</th>
                <th>Renewal (months)</th>
                <th>Blocks</th>
                {edit ? (
                  <th>
                    <span className="sr-only">Delete</span>
                  </th>
                ) : null}
              </tr>
            </thead>
            <tbody>
              {db.requirements.map((r) =>
                edit ? (
                  <tr key={r.id}>
                    <td className="min-w-52">
                      <Input aria-label="Requirement name" value={r.name} onChange={(e) => patch(r.id, { name: e.target.value })} />
                    </td>
                    <td className="min-w-40">
                      <Select aria-label={`Group for ${r.name}`} value={r.group} onChange={(e) => patch(r.id, { group: e.target.value as ComplianceGroup })}>
                        {(Object.keys(GROUP_LABEL) as ComplianceGroup[]).map((g) => (
                          <option key={g} value={g}>
                            {GROUP_LABEL[g]}
                          </option>
                        ))}
                      </Select>
                    </td>
                    <td className="min-w-64">
                      <Input aria-label={`Applies to for ${r.name}`} value={r.appliesTo} onChange={(e) => patch(r.id, { appliesTo: e.target.value })} />
                    </td>
                    <td className="min-w-36">
                      <Select aria-label={`Age condition for ${r.name}`} value={r.ageCondition} onChange={(e) => patch(r.id, { ageCondition: e.target.value as Requirement["ageCondition"] })}>
                        <option value="all">All ages</option>
                        <option value="18plus">18 and older</option>
                      </Select>
                    </td>
                    <td className="w-28">
                      <Input
                        aria-label={`Renewal period in months for ${r.name}`}
                        type="number"
                        min={0}
                        placeholder="One time"
                        value={r.renewalMonths ?? ""}
                        onChange={(e) => patch(r.id, { renewalMonths: e.target.value ? Math.max(1, Number(e.target.value)) : null })}
                      />
                    </td>
                    <td>
                      <span className="flex gap-3">
                        {BLOCKS.map((b) => (
                          <label key={b} className="flex items-center gap-1.5 whitespace-nowrap text-[13px] text-ink">
                            <input type="checkbox" className="accent-[#ff7a3d]" checked={r.blocks.includes(b)} onChange={() => toggleBlock(r, b)} />
                            {b[0].toUpperCase() + b.slice(1)}
                          </label>
                        ))}
                      </span>
                    </td>
                    <td>
                      <Button size="icon" variant="ghost" aria-label={`Delete rule ${r.name}`} onClick={() => removeRule(r)}>
                        <Trash2 />
                      </Button>
                    </td>
                  </tr>
                ) : (
                  <tr key={r.id}>
                    <td className="font-medium text-ink">
                      {r.name} {r.encouraged ? <Badge className="ml-1">Encouraged</Badge> : null}
                    </td>
                    <td>{GROUP_LABEL[r.group]}</td>
                    <td className="max-w-sm text-muted">{r.appliesTo}</td>
                    <td>{r.ageCondition === "18plus" ? "18 and older" : "All ages"}</td>
                    <td>{r.renewalMonths ?? "One time"}</td>
                    <td>{r.blocks.length ? r.blocks.join(", ") : "Nothing"}</td>
                  </tr>
                ),
              )}
            </tbody>
          </table>
        </div>
      </Card>

      <Card className="mt-5">
        <CardHeader>
          <div>
            <CardTitle>Roles and permissions</CardTitle>
            <CardDescription>The View as switcher in the top bar applies this matrix across the whole app.</CardDescription>
          </div>
        </CardHeader>
        <div className="overflow-x-auto">
          <table className="tbl">
            <thead>
              <tr>
                <th>Role</th>
                <th>Adds items</th>
                <th>Sees</th>
                <th>Approves</th>
              </tr>
            </thead>
            <tbody>
              {ROLES.map((r) => (
                <tr key={r.key} className={cn(r.key === role && "bg-raised")}>
                  <td className="whitespace-nowrap font-medium text-ink">
                    {r.label} {r.key === role ? <Badge tone="accent" className="ml-1">Viewing as</Badge> : null}
                  </td>
                  <td>{r.adds}</td>
                  <td>{r.sees}</td>
                  <td>{r.approves}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      <Card className="mt-5 scroll-mt-20" id="staff">
        <CardHeader>
          <div>
            <CardTitle>Staff directory</CardTitle>
            <CardDescription>Names and titles from the public academy staff page. Records marked Sample staff are fictional.</CardDescription>
          </div>
        </CardHeader>
        <CardContent className="space-y-5">
          {STAFF_GROUPS.map((g) => {
            const list = db.staff.filter((s) => s.group === g);
            if (!list.length) return null;
            return (
              <section key={g} aria-label={g}>
                <h3 className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-muted">{g}</h3>
                <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                  {list.map((s) => (
                    <li key={s.id} className="flex items-center gap-2.5 rounded-lg border border-line bg-raised px-3 py-2">
                      <Avatar name={s.name} size={30} />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-medium text-ink">{s.name}</span>
                        <span className="block truncate text-xs text-muted">{s.title}</span>
                      </span>
                      {s.sample ? <Badge tone="warning">Sample staff</Badge> : null}
                    </li>
                  ))}
                </ul>
              </section>
            );
          })}
        </CardContent>
      </Card>
    </div>
  );
}
