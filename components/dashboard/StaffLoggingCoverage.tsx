"use client";

import { ProgressBar } from "@/components/common";
import { Badge } from "@/components/ui/badge";
import { daysFromToday, relDay } from "@/lib/dates";
import { can } from "@/lib/permissions";
import { useApp } from "@/lib/store";
import { pct } from "@/lib/utils";
import { Panel } from "./shared";

/** Notes logged per coach over the last 14 days. Shown on the Staff board, linked from the director dashboard. */
export function StaffLoggingCoverage() {
  const { db, team, role } = useApp();
  if (!can(role, "viewStaffCoverage")) return null;
  const coaches = db.staff.filter(
    (s) => !s.sample && (s.group === "Coaching" || s.group === "Goalkeeping") && (team === "All" || !s.team || s.team === team),
  );
  const rows = coaches.map((s) => {
    const mine = db.observations.filter((o) => o.authorId === s.id);
    const recent = mine.filter((o) => daysFromToday(o.date) >= -14);
    const group = s.team ? db.players.filter((p) => p.team === s.team) : db.players.filter((p) => p.position === "GK");
    const covered = new Set(recent.map((o) => o.playerId)).size;
    return { s, notes: recent.length, covered, group: group.length, last: mine[0]?.date };
  });

  return (
    <section id="staff-logging" className="mt-5 scroll-mt-20">
      <Panel title="Staff logging coverage" action={<Badge tone="neutral">Sample data · last 14 days</Badge>}>
        <p className="border-b border-line px-4 py-2.5 text-xs text-muted">
          Sample data. The players are fictional and every number in this table is invented for the demo. It says nothing about any real coach&apos;s work.
        </p>
        <div className="overflow-x-auto">
          <table className="tbl">
            <thead>
              <tr>
                <th>Coach</th>
                <th>Group</th>
                <th>Notes</th>
                <th>Players covered</th>
                <th>Last note</th>
              </tr>
            </thead>
            <tbody>
              {rows.map(({ s, notes, covered, group, last }) => (
                <tr key={s.id}>
                  <td>
                    <span className="block font-medium text-ink">{s.name}</span>
                    <span className="block text-xs text-muted">{s.title}</span>
                  </td>
                  <td>{s.team ?? "Goalkeepers"}</td>
                  <td>{notes}</td>
                  <td>
                    <div className="flex items-center gap-2">
                      <ProgressBar value={pct(covered, group)} label={`${s.name} players covered`} className="w-20" />
                      <span className="whitespace-nowrap">
                        {covered} of {group}
                      </span>
                    </div>
                  </td>
                  <td className="whitespace-nowrap text-muted">{last ? relDay(last) : "Not yet"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Panel>
    </section>
  );
}
