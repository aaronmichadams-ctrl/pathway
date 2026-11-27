"use client";

import { useMemo, useState } from "react";
import { Info } from "lucide-react";
import type { ClipSource } from "@/data/types";
import { can } from "@/lib/permissions";
import { useApp } from "@/lib/store";
import { Empty, Notice, PageHeader } from "@/components/common";
import { ClipCard } from "@/components/film/ClipCard";
import { LinkClipDialog } from "@/components/film/LinkClipDialog";
import { Field, Input, Select } from "@/components/ui/input";

const SOURCES: ClipSource[] = ["Hudl", "Veo", "Sport Session Planner", "Upload"];

export default function FilmPage() {
  const { db, role, visiblePlayers, team } = useApp();
  const [source, setSource] = useState("all");
  const [tag, setTag] = useState("all");
  const [q, setQ] = useState("");

  const visible = useMemo(() => {
    const ids = new Set(visiblePlayers.map((p) => p.id));
    return db.clips.filter((c) => c.playerIds.some((id) => ids.has(id)));
  }, [db.clips, visiblePlayers]);
  const tags = useMemo(() => Array.from(new Set(visible.flatMap((c) => c.tags))).sort(), [visible]);
  const term = q.trim().toLowerCase();
  const clips = visible.filter(
    (c) =>
      (source === "all" || c.source === source) &&
      (tag === "all" || c.tags.includes(tag)) &&
      (!term ||
        c.title.toLowerCase().includes(term) ||
        c.playerIds.some((id) => db.players.find((p) => p.id === id)?.name.toLowerCase().includes(term))),
  );
  const own = role === "player";

  return (
    <div>
      <PageHeader
        title={own ? "My clips" : "Film"}
        subtitle={own ? "Clips your coaches have linked to you and your goals." : `Clip library for ${team === "All" ? "all teams" : team}. ${visible.length} clips linked to players.`}
        actions={<LinkClipDialog />}
      />
      {can(role, "linkClip") ? (
        <div className="mb-4">
          <Notice icon={<Info />}>Direct Hudl integration requires a partnership; links work today.</Notice>
        </div>
      ) : null}
      <div className="mb-4 grid gap-3 rounded-xl border border-line bg-surface p-3 sm:grid-cols-3">
        <Field label="Search" htmlFor="film-q">
          <Input id="film-q" type="search" placeholder="Title or player" value={q} onChange={(e) => setQ(e.target.value)} />
        </Field>
        <Field label="Source" htmlFor="film-source">
          <Select id="film-source" value={source} onChange={(e) => setSource(e.target.value)}>
            <option value="all">All sources</option>
            {SOURCES.map((s) => (
              <option key={s}>{s}</option>
            ))}
          </Select>
        </Field>
        <Field label="Tag" htmlFor="film-tag">
          <Select id="film-tag" value={tag} onChange={(e) => setTag(e.target.value)}>
            <option value="all">All tags</option>
            {tags.map((t) => (
              <option key={t}>{t}</option>
            ))}
          </Select>
        </Field>
      </div>
      {clips.length === 0 ? (
        <div className="rounded-xl border border-line bg-surface">
          <Empty>
            No clips match these filters.{" "}
            <button
              type="button"
              className="font-medium text-accent-text hover:underline"
              onClick={() => {
                setQ("");
                setSource("all");
                setTag("all");
              }}
            >
              Clear filters
            </button>
          </Empty>
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {clips.map((c) => (
            <ClipCard key={c.id} clip={c} db={db} showPlayers={!own} />
          ))}
        </div>
      )}
    </div>
  );
}
