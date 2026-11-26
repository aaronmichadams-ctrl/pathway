"use client";

import { Bar, BarChart, CartesianGrid, Cell, ReferenceArea, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

export interface MinutesRow {
  name: string;
  minutes: number;
  under: boolean;
}

/** Season minutes per player with the 40 to 80 percent target band. */
export function MinutesChart({ rows, available }: { rows: MinutesRow[]; available: number }) {
  const low = Math.round(available * 0.4);
  const high = Math.round(available * 0.8);
  return (
    <div style={{ height: Math.max(220, rows.length * 24 + 40) }} role="img" aria-label={`Bar chart of season minutes per player. Target band ${low} to ${high} minutes.`}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={rows} layout="vertical" margin={{ top: 4, right: 16, bottom: 4, left: 4 }}>
          <CartesianGrid stroke="#243244" horizontal={false} />
          <XAxis type="number" domain={[0, available]} tick={{ fill: "#93A3B5", fontSize: 11 }} stroke="#243244" />
          <YAxis type="category" dataKey="name" width={118} tick={{ fill: "#E8EEF4", fontSize: 11 }} stroke="#243244" interval={0} />
          <ReferenceArea x1={low} x2={high} fill="#2BB3A3" fillOpacity={0.12} stroke="#2BB3A3" strokeOpacity={0.35} strokeDasharray="3 3" />
          <Tooltip
            cursor={{ fill: "rgba(255,255,255,0.04)" }}
            contentStyle={{ background: "#16212E", border: "1px solid #243244", borderRadius: 8, color: "#E8EEF4", fontSize: 12 }}
            formatter={(v) => [`${v} of ${available} minutes`, "Played"]}
          />
          <Bar dataKey="minutes" radius={[0, 4, 4, 0]} isAnimationActive={false}>
            {rows.map((r) => (
              <Cell key={r.name} fill={r.under ? "#F2877A" : "#2BB3A3"} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
