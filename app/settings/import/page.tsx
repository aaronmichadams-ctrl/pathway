"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { ArrowLeft, Download, FileUp, RotateCcw, ShieldAlert, TriangleAlert, Upload } from "lucide-react";
import { Empty, Notice, NoAccess, PageHeader } from "@/components/common";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/input";
import { POSITIONS, TEAMS, type ImportedRow } from "@/data/types";
import { can } from "@/lib/permissions";
import { useApp } from "@/lib/store";
import { downloadFile } from "@/lib/utils";

const TEMPLATE = [
  "name,birth date,team,position,number,school,guardian email",
  "Sample Player One,2011-03-14,U16,CM,8,Atlanta International School,guardian.one@example.com",
  "Sample Player Two,2011-09-02,U16,GK,1,Online school program,guardian.two@example.com",
  '"Sample Player Three",2013-01-27,U14,ST,9,"Brookhaven Collegiate",guardian.three@example.com',
].join("\n");

/** Small CSV parser that handles quoted fields, escaped quotes and CRLF. */
function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;
  const src = text.replace(/^﻿/, "");
  for (let i = 0; i < src.length; i++) {
    const ch = src[i];
    if (quoted) {
      if (ch === '"') {
        if (src[i + 1] === '"') {
          cell += '"';
          i++;
        } else quoted = false;
      } else cell += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === ",") {
      row.push(cell);
      cell = "";
    } else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && src[i + 1] === "\n") i++;
      row.push(cell);
      cell = "";
      if (row.some((c) => c.trim())) rows.push(row);
      row = [];
    } else cell += ch;
  }
  row.push(cell);
  if (row.some((c) => c.trim())) rows.push(row);
  return rows;
}

const COLUMNS: { key: keyof ImportedRow; label: string; match: RegExp }[] = [
  { key: "name", label: "Name", match: /name/ },
  { key: "birthDate", label: "Birth date", match: /birth|dob/ },
  { key: "team", label: "Team", match: /team|age/ },
  { key: "position", label: "Position", match: /pos/ },
  { key: "number", label: "Number", match: /num|shirt|#/ },
  { key: "school", label: "School", match: /school/ },
  { key: "guardianEmail", label: "Guardian email", match: /guardian|parent|email/ },
];

function toRows(grid: string[][]): { rows: ImportedRow[]; error?: string } {
  if (grid.length < 2) return { rows: [], error: "The file needs a header row and at least one player." };
  const header = grid[0].map((h) => h.trim().toLowerCase());
  const idx = {} as Record<keyof ImportedRow, number>;
  for (const c of COLUMNS) {
    // "name" must not match "guardian name"; guardian email takes the first guardian/parent/email column.
    idx[c.key] = header.findIndex((h) => (c.key === "name" ? h === "name" || h === "player" || h === "player name" : c.match.test(h)));
  }
  if (idx.name < 0) return { rows: [], error: 'No "name" column found. Download the template to see the expected headers.' };
  const rows = grid.slice(1).map((r) => {
    const get = (k: keyof ImportedRow) => (idx[k] >= 0 ? (r[idx[k]] ?? "").trim() : "");
    return { name: get("name"), birthDate: get("birthDate"), team: get("team"), position: get("position"), number: get("number"), school: get("school"), guardianEmail: get("guardianEmail") };
  });
  return { rows };
}

function issuesFor(r: ImportedRow): string[] {
  const out: string[] = [];
  if (!r.name) out.push("Missing name (row will be skipped)");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(r.birthDate)) out.push("Birth date should be YYYY-MM-DD");
  if (!(TEAMS as string[]).includes(r.team.toUpperCase().replace(/\s/g, ""))) out.push("Team will be matched to the nearest age group");
  if (!(POSITIONS as string[]).includes(r.position.toUpperCase())) out.push("Position will be mapped to the closest role");
  if (r.guardianEmail && !/^\S+@\S+\.\S+$/.test(r.guardianEmail)) out.push("Guardian email looks invalid");
  if (!r.guardianEmail) out.push("No guardian email");
  return out;
}

export default function ImportPage() {
  const { db, role, importRoster, resetRoster, toast } = useApp();
  const router = useRouter();
  const [rows, setRows] = useState<ImportedRow[]>([]);
  const [fileName, setFileName] = useState("");
  const [error, setError] = useState("");

  if (!can(role, "importRoster")) return <NoAccess detail="Roster import is available to the Academy Director and Admin roles." />;

  const onFile = async (file: File | undefined) => {
    if (!file) return;
    try {
      const text = await file.text();
      const { rows: parsed, error: err } = toRows(parseCsv(text));
      setFileName(file.name);
      setRows(parsed);
      setError(err ?? "");
    } catch {
      setRows([]);
      setError("This file could not be read. Save it as a CSV and try again.");
    }
  };

  const valid = rows.filter((r) => r.name);
  const withIssues = rows.filter((r) => issuesFor(r).length).length;

  const replace = () => {
    importRoster(valid);
    toast(`Roster replaced with ${valid.length} players from ${fileName}.`);
    router.push(role === "admin" ? "/" : "/players");
  };
  const restore = () => {
    resetRoster();
    setRows([]);
    setFileName("");
    toast("Sample roster restored.", "info");
  };

  return (
    <div>
      <Link href="/settings" className="mb-3 inline-flex items-center gap-1.5 text-sm text-muted hover:text-ink">
        <ArrowLeft className="size-4" aria-hidden="true" /> Settings
      </Link>
      <PageHeader
        title="Roster import"
        subtitle="Load a real roster for the pilot. The file is read in this browser and never uploaded."
        actions={
          <>
            <Button variant="secondary" onClick={() => downloadFile("promesa-roster-template.csv", TEMPLATE)}>
              <Download /> Download template CSV
            </Button>
            {db.importedRoster ? (
              <Button variant="outline" onClick={restore}>
                <RotateCcw /> Restore sample roster
              </Button>
            ) : null}
          </>
        }
      />

      <div className="mb-4 space-y-3">
        <Notice tone="warning" icon={<ShieldAlert />}>
          <p className="font-medium">Real player data needs parent consent and club approval before upload.</p>
          <p className="text-muted">
            Imported rosters are kept in this browser only (local storage) and are never sent to a server or saved in the code repository. Use the sample roster for demos.
          </p>
        </Notice>
        {db.importedRoster ? (
          <Notice tone="teal">
            An imported roster with {db.players.length} players is active. Health, academics and compliance records around it are still generated sample data.
          </Notice>
        ) : null}
      </div>

      <Card className="mb-5">
        <CardHeader>
          <div>
            <CardTitle>1. Choose a CSV file</CardTitle>
            <CardDescription>Columns: name, birth date (YYYY-MM-DD), team, position, number, school, guardian email.</CardDescription>
          </div>
        </CardHeader>
        <CardContent>
          <Label htmlFor="roster-file">Roster CSV</Label>
          <div className="flex flex-wrap items-center gap-3">
            <input
              id="roster-file"
              type="file"
              accept=".csv,text/csv"
              onChange={(e) => onFile(e.target.files?.[0])}
              className="block max-w-full text-sm text-muted file:mr-3 file:h-9 file:cursor-pointer file:rounded-lg file:border file:border-line file:bg-raised file:px-3 file:text-sm file:font-medium file:text-ink"
            />
            {fileName ? (
              <Badge tone="info">
                <FileUp /> {fileName}
              </Badge>
            ) : null}
          </div>
          {error ? (
            <p role="alert" className="mt-3 flex items-center gap-2 text-sm text-danger">
              <TriangleAlert className="size-4" aria-hidden="true" /> {error}
            </p>
          ) : null}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <div>
            <CardTitle>2. Preview and replace</CardTitle>
            <CardDescription>
              {rows.length ? `${valid.length} players ready, ${withIssues} rows with notes` : "Rows appear here after you choose a file."}
            </CardDescription>
          </div>
          <Button disabled={valid.length === 0} onClick={replace}>
            <Upload /> Replace sample roster
          </Button>
        </CardHeader>
        <div className="max-h-[520px] overflow-auto">
          <table className="tbl">
            <thead>
              <tr>
                <th>Row</th>
                {COLUMNS.map((c) => (
                  <th key={c.key}>{c.label}</th>
                ))}
                <th>Check</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r, i) => {
                const issues = issuesFor(r);
                return (
                  <tr key={i}>
                    <td className="tabular-nums text-muted">{i + 2}</td>
                    {COLUMNS.map((c) => (
                      <td key={c.key} className={c.key === "name" ? "font-medium text-ink" : undefined}>
                        {r[c.key] || <span className="text-muted">Empty</span>}
                      </td>
                    ))}
                    <td className="min-w-56">
                      {issues.length ? (
                        <span className="flex flex-col gap-1">
                          {issues.map((x) => (
                            <Badge key={x} tone={x.startsWith("Missing name") ? "danger" : "warning"} className="w-fit whitespace-normal">
                              {x}
                            </Badge>
                          ))}
                        </span>
                      ) : (
                        <Badge tone="success">Ready</Badge>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          {rows.length === 0 ? <Empty>No file loaded yet. Download the template to see the format.</Empty> : null}
        </div>
      </Card>
    </div>
  );
}
