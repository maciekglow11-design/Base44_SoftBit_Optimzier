import { TWEAKS } from "./tweaks";
import { buildScanSpec } from "./tweak-state";

// =====================================================================
// Conflict detection for the current selection.
//
// Two sources:
//  1. Registry collisions — two selected tweaks write the same value name.
//     Detected from the same literal writes the state scanner uses, so it
//     also covers tweaks added later.
//  2. Curated groups — tweaks whose effect is command-based (power plans,
//     adapter DNS, services) and therefore invisible to a registry scan.
//
// A conflict is never auto-fixed: the panel only shows it and lets the user
// drop one side of the pair.
// =====================================================================

export type ConflictKind = "exclusive" | "duplicate";

export interface TweakConflict {
  kind: ConflictKind;
  /** Tweak ids involved — the first one is what a "keep this" action keeps. */
  ids: string[];
  label: string;
  detail: string;
}

interface CuratedGroup {
  ids: string[];
  label: string;
  detail: string;
}

/** Groups where running two of them means the last one silently wins. */
const EXCLUSIVE_GROUPS: CuratedGroup[] = [
  {
    ids: ["net-cloudflare-dns", "net-google-dns", "net-quad9-dns"],
    label: "Pick one DNS provider",
    detail:
      "Each of these rewrites the DNS servers of every adapter, so only the last one run stays in effect.",
  },
  {
    ids: ["perf-ultimate-power", "perf-high-perf-plan", "game-power-plan-custom"],
    label: "Pick one power plan",
    detail:
      "All three switch the active power scheme; the others are discarded the moment another one runs.",
  },
  {
    ids: ["perf-disable-wsearch", "startup-disable-wsearch-svc"],
    label: "Windows Search set two ways",
    detail:
      "One sets the indexer to Manual, the other disables it outright — which one you end up with depends on the order they run in.",
  },
];

/** Groups that overlap so closely that only one of them is worth selecting. */
const DUPLICATE_GROUPS: CuratedGroup[] = [
  {
    ids: ["perf-disable-animations", "perf-visual-effects-best"],
    label: "Visual effects set twice",
    detail:
      "'Adjust for best performance' already turns off animations and transparency, so the extra tweak only repeats work.",
  },
];

interface Write {
  id: string;
  value: string;
}

function describeValue(value: string | number | null): string {
  return value === null ? "removes it" : `sets ${value}`;
}

export function findConflicts(ids: Iterable<string>): TweakConflict[] {
  const selected = new Set(ids);
  const conflicts: TweakConflict[] = [];

  for (const group of EXCLUSIVE_GROUPS) {
    const hit = group.ids.filter((id) => selected.has(id));
    if (hit.length > 1)
      conflicts.push({ kind: "exclusive", ids: hit, label: group.label, detail: group.detail });
  }
  for (const group of DUPLICATE_GROUPS) {
    const hit = group.ids.filter((id) => selected.has(id));
    if (hit.length > 1)
      conflicts.push({ kind: "duplicate", ids: hit, label: group.label, detail: group.detail });
  }

  // Registry collisions: same path + value name written by two tweaks.
  const writes = new Map<string, Write[]>();
  for (const tweak of TWEAKS) {
    if (!selected.has(tweak.id)) continue;
    for (const check of buildScanSpec(tweak).registry) {
      const key = `${check.path}::${check.name}`;
      const rows = writes.get(key) ?? [];
      rows.push({ id: tweak.id, value: describeValue(check.value) });
      writes.set(key, rows);
    }
  }

  const overlapping = new Set<string>();
  const overlappingIds = new Set<string>();
  for (const [key, rows] of writes) {
    if (rows.length < 2) continue;
    const name = key.slice(key.indexOf("::") + 2);
    if (new Set(rows.map((r) => r.value)).size > 1) {
      conflicts.push({
        kind: "exclusive",
        ids: rows.map((r) => r.id),
        label: `Two different values for ${name}`,
        detail: `${rows.map((r) => `${r.id} ${r.value}`).join(", ")} — only the last script run survives.`,
      });
    } else {
      overlapping.add(name);
      for (const r of rows) overlappingIds.add(r.id);
    }
  }
  if (overlapping.size > 0) {
    conflicts.push({
      kind: "duplicate",
      ids: [...overlappingIds],
      label: "Overlapping settings",
      detail: `${overlapping.size} setting${overlapping.size === 1 ? " is" : "s are"} written identically by more than one selected tweak — harmless, but only one is needed.`,
    });
  }

  return conflicts.sort((a, b) => Number(a.kind === "duplicate") - Number(b.kind === "duplicate"));
}

/** Selection without one side of a conflict, keeping the first tweak listed. */
export function keepFirst(selected: ReadonlySet<string>, conflict: TweakConflict): string[] {
  const [keep, ...drop] = conflict.ids;
  return [...selected].filter((id) => id === keep || !drop.includes(id));
}
