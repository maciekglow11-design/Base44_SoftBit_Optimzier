import { describe, expect, it } from "vitest";
import { TWEAKS } from "@/lib/optimizer/tweaks";
import { buildScanSpec } from "@/lib/optimizer/tweak-state";
import { buildRevertScript, canRevert } from "@/lib/optimizer/script";
import { needsAdmin } from "@/lib/optimizer/tweak-admin";

const POLISH_IDS = [
  "perf-folder-type-discovery-off",
  "perf-disable-thumbnail-previews",
  "perf-hide-start-recommended",
  "game-audio-ducking-off",
];

function tweak(id: string) {
  const t = TWEAKS.find((row) => row.id === id);
  if (!t) throw new Error(`Missing tweak ${id}`);
  return t;
}

describe("polish tweaks", () => {
  it("are part of the catalog", () => {
    for (const id of POLISH_IDS) expect(tweak(id).id).toBe(id);
  });

  it("can be verified from literal registry writes", () => {
    for (const id of POLISH_IDS) {
      const spec = buildScanSpec(tweak(id));
      expect(spec.complete, id).toBe(true);
      expect(spec.registry.length, id).toBeGreaterThan(0);
    }
  });

  it("can be undone", () => {
    for (const id of POLISH_IDS) {
      expect(canRevert(tweak(id)), id).toBe(true);
      expect(buildRevertScript([tweak(id)]), id).toContain(`SB-Restore '${id}'`);
    }
  });

  it("does not request elevation for per-user settings", () => {
    expect(needsAdmin(tweak("perf-folder-type-discovery-off"))).toBe(false);
    expect(needsAdmin(tweak("game-audio-ducking-off"))).toBe(false);
  });

  it("still elevates machine-wide and service changes", () => {
    expect(needsAdmin(tweak("perf-disable-wsearch"))).toBe(true);
    expect(needsAdmin(tweak("perf-hide-start-recommended"))).toBe(true);
  });
});
