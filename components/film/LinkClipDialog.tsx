"use client";

import { useState } from "react";
import { Info, Link2 } from "lucide-react";
import type { Clip, ClipSource } from "@/data/types";
import { isoIn } from "@/lib/dates";
import { can } from "@/lib/permissions";
import { useApp } from "@/lib/store";
import { Notice } from "@/components/common";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogFooter, DialogTrigger } from "@/components/ui/dialog";
import { Field, Input, Select } from "@/components/ui/input";

export const CLIP_TAGS = ["Build-up", "Pressing", "Transition", "Attacking", "Defending", "Set pieces", "Finishing", "Goalkeeping", "Training", "1v1"];

function detectSource(url: string): ClipSource {
  const u = url.toLowerCase();
  if (u.includes("hudl")) return "Hudl";
  if (u.includes("veo")) return "Veo";
  if (u.includes("sportsessionplanner")) return "Sport Session Planner";
  return "Upload";
}

/** "Link clip" modal. Pass `playerId` to pre-select and lock a player (profile film tab). */
export function LinkClipDialog({ playerId }: { playerId?: string }) {
  const { db, update, role, visiblePlayers, toast } = useApp();
  const [open, setOpen] = useState(false);
  const [url, setUrl] = useState("");
  const [title, setTitle] = useState("");
  const [selected, setSelected] = useState<string[]>(playerId ? [playerId] : []);
  const [tag, setTag] = useState(CLIP_TAGS[0]);
  const [focusAreaId, setFocusAreaId] = useState("");
  const [error, setError] = useState("");

  if (!can(role, "linkClip")) return null;

  const options = [...visiblePlayers].sort((a, b) => a.name.localeCompare(b.name));
  const focusOptions = db.focusAreas.filter((f) => selected.includes(f.playerId));

  const onOpenChange = (next: boolean) => {
    setOpen(next);
    if (next) {
      setUrl("");
      setTitle("");
      setSelected(playerId ? [playerId] : []);
      setTag(CLIP_TAGS[0]);
      setFocusAreaId("");
      setError("");
    }
  };

  const toggle = (id: string) => {
    setSelected((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]));
    setFocusAreaId("");
  };

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!/^https?:\/\/\S+\.\S+/.test(url.trim())) return setError("Paste a full link that starts with http or https.");
    if (selected.length === 0) return setError("Pick at least one player.");
    const first = db.players.find((p) => p.id === selected[0]);
    if (!first) return;
    const clip: Clip = {
      id: `clip-link-${db.clips.length + 1}-${selected[0]}`,
      team: first.team,
      playerIds: selected,
      title: title.trim() || `Linked clip: ${tag}`,
      source: detectSource(url),
      duration: "0:45",
      timestamp: "00:00",
      date: isoIn(0),
      tags: [tag],
      url: url.trim(),
      focusAreaId: focusAreaId || undefined,
    };
    update((d) => ({ ...d, clips: [clip, ...d.clips] }));
    toast(`Clip linked to ${selected.length} ${selected.length === 1 ? "player" : "players"}`);
    setOpen(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogTrigger asChild>
        <Button variant="secondary">
          <Link2 /> Link clip
        </Button>
      </DialogTrigger>
      <DialogContent title="Link clip" description="Paste a link from Hudl, Veo, Sport Session Planner or any video host.">
        <form onSubmit={submit} className="space-y-3">
          <Field label="Clip URL" htmlFor="clip-url">
            <Input id="clip-url" type="url" inputMode="url" placeholder="https://www.hudl.com/video/..." value={url} onChange={(e) => setUrl(e.target.value)} required />
          </Field>
          <Field label="Title (optional)" htmlFor="clip-title">
            <Input id="clip-title" placeholder="Receiving on the half turn vs mid-block" value={title} onChange={(e) => setTitle(e.target.value)} />
          </Field>
          {playerId ? null : (
            <fieldset>
              <legend className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-muted">Players</legend>
              <div className="max-h-36 overflow-y-auto rounded-lg border border-line bg-bg p-1.5">
                {options.map((p) => (
                  <label key={p.id} className="flex cursor-pointer items-center gap-2 rounded px-1.5 py-1 text-sm hover:bg-raised">
                    <input type="checkbox" className="accent-[#ff7a3d]" checked={selected.includes(p.id)} onChange={() => toggle(p.id)} />
                    <span className="text-ink">{p.name}</span>
                    <span className="text-xs text-muted">
                      {p.team} {p.position}
                    </span>
                  </label>
                ))}
              </div>
            </fieldset>
          )}
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Tag" htmlFor="clip-tag">
              <Select id="clip-tag" value={tag} onChange={(e) => setTag(e.target.value)}>
                {CLIP_TAGS.map((t) => (
                  <option key={t}>{t}</option>
                ))}
              </Select>
            </Field>
            <Field label="Attach to focus area" htmlFor="clip-focus">
              <Select id="clip-focus" value={focusAreaId} onChange={(e) => setFocusAreaId(e.target.value)} disabled={focusOptions.length === 0}>
                <option value="">None</option>
                {focusOptions.map((f) => (
                  <option key={f.id} value={f.id}>
                    {selected.length > 1 ? `${db.players.find((p) => p.id === f.playerId)?.lastName}: ` : ""}
                    {f.title}
                  </option>
                ))}
              </Select>
            </Field>
          </div>
          {error ? (
            <p role="alert" className="text-sm text-danger">
              {error}
            </p>
          ) : null}
          <Notice icon={<Info />}>Direct Hudl integration requires a partnership; links work today.</Notice>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button type="submit">Link clip</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
