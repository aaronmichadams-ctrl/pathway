"use client";

import { Building2, Download, Eye, FileSignature, HeartPulse, GraduationCap, HeartHandshake, Lock, ShieldCheck, Trash2 } from "lucide-react";
import type { Dataset } from "@/data/types";
import { ROLES } from "@/lib/permissions";
import { attendanceSummary } from "@/lib/selectors";
import { useApp } from "@/lib/store";
import { downloadFile, pct, toCsv } from "@/lib/utils";
import { Notice, PageHeader, ProgressBar } from "@/components/common";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

type Access = "Full" | "Status only" | "Own child" | "Own data" | "None";

/** Who sees the three sensitive kinds of data. Mirrors lib/permissions.ts. */
const SENSITIVE: Record<string, { medical: Access; academic: Access; welfare: Access }> = {
  director: { medical: "Full", academic: "Full", welfare: "Full" },
  headCoach: { medical: "Status only", academic: "Status only", welfare: "Status only" },
  assistantCoach: { medical: "Status only", academic: "Status only", welfare: "Status only" },
  gkCoach: { medical: "Status only", academic: "Status only", welfare: "Status only" },
  performance: { medical: "Full", academic: "Status only", welfare: "Status only" },
  idp: { medical: "Status only", academic: "Status only", welfare: "Status only" },
  medical: { medical: "Full", academic: "None", welfare: "Status only" },
  education: { medical: "Status only", academic: "Full", welfare: "Full" },
  psychologist: { medical: "Status only", academic: "Status only", welfare: "Full" },
  admin: { medical: "None", academic: "None", welfare: "None" },
  scout: { medical: "None", academic: "None", welfare: "None" },
  parent: { medical: "Own child", academic: "Own child", welfare: "None" },
  player: { medical: "Own data", academic: "None", welfare: "None" },
};

const ACCESS_TONE = { Full: "teal", "Status only": "info", "Own child": "accent", "Own data": "accent", None: "neutral" } as const;

const CONSENTS = [
  {
    id: "pa-travel",
    name: "Data use, travel and medical consent",
    detail: "Lets the academy hold contact, medical and training data for the player and share it with the staff who look after them.",
  },
  {
    id: "pa-records",
    name: "School records release",
    detail: "Lets the school share attendance and grades with the Player Welfare and Education Officer. Coaches never see grades.",
  },
  {
    id: "pl-media",
    name: "Media release",
    detail: "Covers match film and photos used for coaching and club communications.",
  },
  {
    id: "pa-emergency",
    name: "Emergency contacts",
    detail: "Who to call, and who may collect the player.",
  },
];

const SECURITY = [
  { title: "Where data lives", body: "Hosted in the United States with a major cloud provider, in a database dedicated to the club." },
  { title: "Encryption", body: "Encrypted in transit and at rest. Medical, academic and welfare fields get an extra layer of field-level encryption." },
  { title: "Sign-in", body: "Single sign-on with the club's accounts and two-step verification for every staff member." },
  { title: "Access logs", body: "Every view of a medical, academic or welfare record is logged with who, what and when. The Academy Director can review the log." },
  { title: "Backups and retention", body: "Daily backups. Data for players who leave is removed on a schedule the club sets." },
  { title: "Independent review", body: "An external security assessment before any real player data is loaded." },
];

function exportRows(db: Dataset, playerIds: string[]): (string | number)[][] {
  const rows: (string | number)[][] = [["Player", "Team", "Position", "Number", "School", "Availability", "Training attended", "Training sessions", "Focus areas", "Observations", "Consent items complete"]];
  for (const id of playerIds) {
    const p = db.players.find((x) => x.id === id);
    if (!p) continue;
    const att = attendanceSummary(db, id);
    const consent = db.complianceItems.filter((c) => c.subjectId === id && c.group === "parents");
    rows.push([
      p.name,
      p.team,
      p.position,
      p.number,
      p.school,
      p.status,
      att.attended,
      att.total,
      db.focusAreas.filter((f) => f.playerId === id).map((f) => f.title).join("; "),
      db.observations.filter((o) => o.playerId === id).length,
      `${consent.filter((c) => c.status === "complete").length} of ${consent.length}`,
    ]);
  }
  return rows;
}

export default function PrivacyPage() {
  const { db, role, visiblePlayers, toast } = useApp();
  const family = role === "parent" || role === "player";
  const scopeIds = family ? [db.demoPlayerId] : visiblePlayers.length ? visiblePlayers.map((p) => p.id) : db.players.map((p) => p.id);
  const child = db.players.find((p) => p.id === db.demoPlayerId);

  const consentStats = CONSENTS.map((c) => {
    const items = db.complianceItems.filter((i) => i.requirementId === c.id && (!family || i.subjectId === db.demoPlayerId));
    const signed = items.filter((i) => i.status === "complete" || i.status === "dueSoon").length;
    return { ...c, total: items.length, signed, open: items.length - signed };
  });

  const exportSample = () => {
    downloadFile(family ? "promesa-sample-export-my-child.csv" : "promesa-sample-export.csv", toCsv(exportRows(db, scopeIds)));
    toast(family ? "Sample export downloaded for your child only." : `Sample export downloaded for ${scopeIds.length} fictional players.`);
  };

  return (
    <div className="mx-auto max-w-5xl space-y-5">
      <PageHeader title="Privacy and data" subtitle="In plain language: who sees what, what families sign, who owns the data and how it is protected." />

      <Notice tone="teal" icon={<ShieldCheck />}>
        This demo uses fictional players and stores nothing. Everything you see is generated in your browser and disappears when you reload.
      </Notice>

      <Card>
        <CardHeader>
          <div>
            <CardTitle className="flex items-center gap-2">
              <Eye className="size-4 text-accent-text" aria-hidden="true" /> Who sees what
            </CardTitle>
            <CardDescription>Access follows the role. Medical, academic and welfare data are the most protected.</CardDescription>
          </div>
        </CardHeader>
        <CardContent className="grid gap-3 border-b border-line sm:grid-cols-3">
          <div className="flex items-start gap-2 text-sm">
            <HeartPulse className="mt-0.5 size-4 shrink-0 text-danger" aria-hidden="true" />
            <p>
              <span className="font-medium text-ink">Medical.</span> <span className="text-muted">Injury detail, load, growth and wellness scores stay with Medical and Performance staff. Coaches see availability only.</span>
            </p>
          </div>
          <div className="flex items-start gap-2 text-sm">
            <GraduationCap className="mt-0.5 size-4 shrink-0 text-info" aria-hidden="true" />
            <p>
              <span className="font-medium text-ink">Academic.</span> <span className="text-muted">Grades stay with Player Welfare and Education. Coaches see on track or needs support.</span>
            </p>
          </div>
          <div className="flex items-start gap-2 text-sm">
            <HeartHandshake className="mt-0.5 size-4 shrink-0 text-success" aria-hidden="true" />
            <p>
              <span className="font-medium text-ink">Welfare.</span> <span className="text-muted">Check-in notes stay with the Psychologist, Player Welfare and Education, and the Academy Director. Others see whether a follow-up is scheduled.</span>
            </p>
          </div>
        </CardContent>
        <div className="overflow-x-auto">
          <table className="tbl">
            <thead>
              <tr>
                <th scope="col">Role</th>
                <th scope="col">Sees</th>
                <th scope="col">Medical</th>
                <th scope="col">Academic</th>
                <th scope="col">Welfare</th>
              </tr>
            </thead>
            <tbody>
              {ROLES.map((r) => {
                const s = SENSITIVE[r.key] ?? { medical: "None", academic: "None", welfare: "None" };
                return (
                  <tr key={r.key}>
                    <td className="whitespace-nowrap font-medium text-ink">
                      {r.label}
                      {r.key === role ? <span className="ml-1.5 text-xs font-normal text-accent-text">(you)</span> : null}
                    </td>
                    <td className="min-w-44 text-muted">{r.sees}</td>
                    {(["medical", "academic", "welfare"] as const).map((k) => (
                      <td key={k}>
                        <Badge tone={ACCESS_TONE[s[k]]}>{s[k]}</Badge>
                      </td>
                    ))}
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
            <CardTitle className="flex items-center gap-2">
              <FileSignature className="size-4 text-accent-text" aria-hidden="true" /> Consent
            </CardTitle>
            <CardDescription>
              What parents and guardians sign before any data is held. {family ? `Status for ${child?.firstName ?? "your child"}.` : "Status counts come from the Compliance page."}
            </CardDescription>
          </div>
        </CardHeader>
        <CardContent>
          <ul className="grid gap-3 md:grid-cols-2">
            {consentStats.map((c) => (
              <li key={c.id} className="rounded-xl border border-line bg-bg p-3.5">
                <div className="flex items-start justify-between gap-2">
                  <p className="text-sm font-medium text-ink">{c.name}</p>
                  <Badge tone={c.open === 0 ? "success" : "warning"}>{c.open === 0 ? "All signed" : `${c.open} open`}</Badge>
                </div>
                <p className="mt-1 text-xs text-muted">{c.detail}</p>
                <div className="mt-2.5 flex items-center gap-2.5">
                  <ProgressBar value={pct(c.signed, c.total)} label={`${c.name} signed`} />
                  <span className="shrink-0 text-xs text-muted">
                    {c.signed} of {c.total} signed
                  </span>
                </div>
              </li>
            ))}
          </ul>
          <p className="mt-3 text-xs text-muted">A family can withdraw consent at any time. Withdrawing stops new data being collected and starts the delete process below.</p>
        </CardContent>
      </Card>

      <div className="grid gap-5 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Building2 className="size-4 text-accent-text" aria-hidden="true" /> Data ownership
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-sm text-ink">
            <p>The club owns its data. Promesa processes it on the club&apos;s behalf and only for the purposes the club sets.</p>
            <p className="text-xs text-muted">The points below are the intended terms for a live agreement with the club.</p>
            <ul className="list-disc space-y-1 pl-5 text-muted">
              <li>Promesa does not sell player data or share it with third parties.</li>
              <li>Player data is not used to train AI models.</li>
              <li>If the club stops using Promesa, it gets a full export and the data is deleted.</li>
              <li>Partner clubs share data only with parent consent.</li>
            </ul>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <div>
              <CardTitle>Export and delete</CardTitle>
              <CardDescription>{family ? "Ask for a copy of your child's data or ask for it to be deleted." : "Every family can ask for a copy of their child's data or ask for it to be deleted."}</CardDescription>
            </div>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="flex flex-wrap gap-2">
              <Button variant="secondary" onClick={exportSample}>
                <Download /> Download sample export (CSV)
              </Button>
              <Button variant="danger" onClick={() => toast("Delete request submitted. In production the club confirms it with the family within 30 days.", "info")}>
                <Trash2 /> Request deletion
              </Button>
            </div>
            <p className="text-xs text-muted">
              The export contains {family ? "only your child's record" : `${scopeIds.length} fictional player records`}. Nothing is deleted in the demo because nothing is stored.
            </p>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <div>
            <CardTitle className="flex items-center gap-2">
              <Lock className="size-4 text-accent-text" aria-hidden="true" /> Storage and security
            </CardTitle>
            <CardDescription>The intended setup for a live club. None of this applies to the demo, which keeps no data.</CardDescription>
          </div>
        </CardHeader>
        <CardContent>
          <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {SECURITY.map((s) => (
              <li key={s.title} className="rounded-xl border border-line bg-bg p-3.5">
                <Badge tone="info">Planned for production</Badge>
                <p className="mt-2 text-sm font-medium text-ink">{s.title}</p>
                <p className="mt-0.5 text-xs text-muted">{s.body}</p>
              </li>
            ))}
          </ul>
        </CardContent>
      </Card>
    </div>
  );
}
