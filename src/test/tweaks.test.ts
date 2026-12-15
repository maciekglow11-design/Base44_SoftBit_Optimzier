import { describe, expect, it } from "vitest";

import { CLEANUP_TOOLS, PRESETS, TWEAKS } from "@/lib/optimizer/tweaks";
import {
  buildRevertScript,
  buildScriptFromCleanups,
  buildScriptFromTweaks,
  canRevert,
  tweakTargets,
} from "@/lib/optimizer/script";

describe("tweak catalog", () => {
  it("has unique tweak and cleanup ids", () => {
    const ids = [...TWEAKS.map((t) => t.id), ...CLEANUP_TOOLS.map((t) => t.id)];
    expect(ids.filter((id, i) => ids.indexOf(id) !== i)).toEqual([]);
  });

  it("only references existing tweaks in presets", () => {
    const ids = new Set(TWEAKS.map((t) => t.id));
    for (const p of PRESETS) {
      for (const id of p.tweakIds) expect(ids.has(id), `${p.id} -> ${id}`).toBe(true);
    }
  });

  it("every tweak has commands and a description", () => {
    for (const t of TWEAKS) {
      expect(t.ps1.length, t.id).toBeGreaterThan(0);
      expect(t.description.length, t.id).toBeGreaterThan(10);
    }
  });
});

describe("script builder", () => {
  it("snapshots registry values and services before changing them", () => {
    const t = TWEAKS.find((x) => x.id === "game-timer-resolution");
    if (!t) throw new Error("Missing test tweak");
    expect(tweakTargets(t).reg).toEqual([
      [
        "HKLM:\\SYSTEM\\CurrentControlSet\\Control\\Session Manager\\kernel",
        "GlobalTimerResolutionRequests",
      ],
    ]);
    const script = buildScriptFromTweaks([t]);
    expect(script).toContain("SB-Snapshot 'game-timer-resolution'");
    expect(script.indexOf("SB-Snapshot 'game-timer-resolution'")).toBeLessThan(
      script.indexOf(
        "Set-ItemProperty -Path 'HKLM:\\SYSTEM\\CurrentControlSet\\Control\\Session Manager\\kernel'",
      ),
    );
  });

  it("detects service changes", () => {
    const t = TWEAKS.find((x) => x.id === "perf-disable-sysmain");
    if (!t) throw new Error("Missing test tweak");
    expect(tweakTargets(t).svc).toContain("SysMain");
    expect(canRevert(t)).toBe(true);
  });

  it("creates missing registry keys before writing", () => {
    const t = TWEAKS.find((x) => x.id === "game-windowed-optimizations");
    if (!t) throw new Error("Missing test tweak");
    expect(buildScriptFromTweaks([t])).toContain(
      "New-Item -Path 'HKCU:\\Software\\Microsoft\\DirectX\\UserGpuPreferences'",
    );
  });

  it("escapes single quotes in titles", () => {
    const first = TWEAKS[0];
    if (!first) throw new Error("Missing test tweak");
    const script = buildScriptFromTweaks([{ ...first, title: "Don't break", id: "x" }]);
    expect(script).toContain("Don''t break");
  });

  it("builds an undo script that restores snapshots and runs explicit reverts", () => {
    const t = TWEAKS.find((x) => x.id === "game-core-parking-off");
    if (!t) throw new Error("Missing test tweak");
    const undo = buildRevertScript([t]);
    expect(undo).toContain("CPMINCORES 0");
    const t2 = TWEAKS.find((x) => x.id === "game-mode-on");
    if (!t2) throw new Error("Missing test tweak");
    expect(buildRevertScript([t2])).toContain("SB-Restore 'game-mode-on'");
  });

  it("generates a cleanup script", () => {
    expect(buildScriptFromCleanups(CLEANUP_TOOLS.slice(0, 2))).toContain("[CLEANUP]");
  });
});
