"use client";

import Link from "next/link";
import { useState } from "react";
import { Send } from "lucide-react";
import { fmtDate, fmtMonth, isoIn, relDay } from "@/lib/dates";
import { useApp } from "@/lib/store";
import { Badge, type Tone } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Field, Select } from "@/components/ui/input";
import { Empty, Kpi, PageHeader, PlayerCell, PositionChip } from "@/components/common";

const TONE: Record<string, Tone> = { sent: "success", draft: "info", due: "warning" };
const LABEL: Record<string, string> = { sent: "Sent", draft: "Draft", due: "Due" };

export default function ReportsPage() {
  const { db, visiblePlayers, role, update, toast } = useApp();
  const [status, setStatus] = useState("all");
  const canSend = role === "headCoach" || role === "director";
  const rows = visiblePlayers
    .map((p) => ({ p, r: db.reports.find((x) => x.playerId === p.id) }))
    .filter((x) => x.r && (status === "all" || x.r.status === status));
  const all = db.reports.filter((r) => visiblePlayers.some((p) => p.id === r.playerId));
  const send = (ids: string[]) => {
    update((d) => ({ ...d, reports: d.reports.map((r) => (ids.includes(r.playerId) ? { ...r, status: "sent", due: isoIn(0) } : r)) }));
    toast(ids.length === 1 ? "Report sent to the family" : `${ids.length} reports sent to families`);
  };
  const pending = rows.filter((x) => x.r!.status !== "sent").map((x) => x.p.id);

  return (
    <>
      <PageHeader
        title="Parent reports"
        subtitle={all[0] ? `Monthly reports for ${fmtMonth(all[0].month)}. Plain-language summaries built from coach notes.` : "Monthly reports"}
        actions={
          canSend ? (
            <Button disabled={pending.length === 0} onClick={() => send(pending)}>
              <Send /> Send all ready ({pending.length})
            </Button>
          ) : null
        }
      />
      <div className="mb-5 grid grid-cols-3 gap-3">
        <Kpi label="Sent" value={all.filter((r) => r.status === "sent").length} tone="success" />
        <Kpi label="Draft" value={all.filter((r) => r.status === "draft").length} tone="info" hint="Summary ready for coach review" />
        <Kpi label="Due" value={all.filter((r) => r.status === "due").length} tone="warning" hint="Needs coach notes" />
      </div>
      <Card>
        <div className="border-b border-line p-3">
          <Field label="Status" htmlFor="report-status" className="max-w-48">
            <Select id="report-status" value={status} onChange={(e) => setStatus(e.target.value)}>
              <option value="all">All statuses</option>
              <option value="sent">Sent</option>
              <option value="draft">Draft</option>
              <option value="due">Due</option>
            </Select>
          </Field>
        </div>
        {rows.length === 0 ? (
          <Empty>
            No reports match this filter.{" "}
            <button type="button" className="font-medium text-accent-text hover:underline" onClick={() => setStatus("all")}>
              Show all reports
            </button>
          </Empty>
        ) : (
          <div className="overflow-x-auto">
            <table className="tbl">
              <thead>
                <tr>
                  <th>Player</th>
                  <th>Team</th>
                  <th>Position</th>
                  <th>Coach</th>
                  <th>Status</th>
                  <th>Date</th>
                  <th>
                    <span className="sr-only">Actions</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {rows.map(({ p, r }) => (
                  <tr key={p.id}>
                    <td>
                      <PlayerCell player={p} href={`/report/${p.id}`} sub={p.guardianName} />
                    </td>
                    <td>{p.team}</td>
                    <td>
                      <PositionChip position={p.position} />
                    </td>
                    <td className="whitespace-nowrap">{r!.coachName}</td>
                    <td>
                      <Badge tone={TONE[r!.status]}>{LABEL[r!.status]}</Badge>
                    </td>
                    <td className="whitespace-nowrap text-muted">
                      {r!.status === "sent" ? `Sent ${fmtDate(r!.due)}` : `Due ${relDay(r!.due).toLowerCase()}`}
                    </td>
                    <td>
                      <div className="flex justify-end gap-2">
                        <Button asChild size="sm" variant="outline">
                          <Link href={`/report/${p.id}`}>Open</Link>
                        </Button>
                        {canSend && r!.status !== "sent" ? (
                          <Button size="sm" variant="secondary" onClick={() => send([p.id])} aria-label={`Send report for ${p.name}`}>
                            <Send /> Send
                          </Button>
                        ) : null}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </>
  );
}
