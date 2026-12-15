import { describe, expect, it } from "vitest";
import { createRequire } from "node:module";
import { TWEAKS, PRESETS, CLEANUP_TOOLS } from "@/lib/optimizer/tweaks";
import { buildScanSpec, classifyScan } from "@/lib/optimizer/tweak-state";
import { buildScriptFromTweaks, buildScriptFromCleanups } from "@/lib/optimizer/script";
import { parseFrameCapture, compareCaptures } from "@/lib/optimizer/presentmon";
const require = createRequire(import.meta.url);
const native = require("../../electron/windows-tools.cjs");
const profiles = require("../../electron/profiles.cjs");
function tweak(id: string) {
  const t = TWEAKS.find((row) => row.id === id);
  if (!t) throw new Error(`Missing tweak ${id}`);
  return t;
}

describe("Windows state verification", () => {
  it("reads the actual expected registry values for Game Mode", () => {
    const spec = buildScanSpec(tweak("game-mode-on"));
    expect(spec.registry.find((r) => r.name === "AutoGameModeEnabled")?.value).toBe(1);
    expect(
      classifyScan(
        spec,
        spec.registry.map(() => true),
      ),
    ).toBe("applied");
  });
  it("marks a manually reverted setting not applied, independently of activity", () => {
    const spec = buildScanSpec(tweak("game-mode-on"));
    expect(
      classifyScan(
        spec,
        spec.registry.map(() => false),
      ),
    ).toBe("not-applied");
  });
  it("does not call a partial VBS probe applied", () => {
    const spec = buildScanSpec(tweak("perf-disable-vbs"));
    expect(spec.complete).toBe(false);
    expect(
      classifyScan(
        spec,
        spec.registry.map(() => true),
      ),
    ).toBe("unknown");
  });
  it("access denied stays unknown instead of being called applied", () => {
    const spec = buildScanSpec(tweak("game-mode-on"));
    expect(
      classifyScan(
        spec,
        spec.registry.map(() => null),
      ),
    ).toBe("unknown");
  });
  it("scan requests cannot inject arbitrary commands into service probes", () => {
    expect(() =>
      native.validateSpecs([
        {
          id: "test",
          registry: [],
          services: [{ name: "SysMain; Remove-Item C:\\", start: "Disabled" }],
        },
      ]),
    ).toThrow("Invalid service probe");
  });
});
describe("Anti-cheat and recovery boundaries", () => {
  it("IFEO is excluded from every preset", () => {
    expect(PRESETS.flatMap((p) => p.tweakIds)).not.toContain("game-cpu-priority-ifeo");
    expect(tweak("game-cpu-priority-ifeo").risk).toBe("advanced");
  });
  it("Appx inventory is saved before package removal", () => {
    const script = buildScriptFromTweaks([tweak("debloat-appx")]);
    expect(script.indexOf("\n  SB-AppxSnapshot")).toBeLessThan(
      script.indexOf(" | Remove-AppxPackage"),
    );
    expect(script).toContain("appx-packages.json");
  });
  it("temp cleanup quarantines file bytes rather than deleting them", () => {
    const tool = CLEANUP_TOOLS.find((t) => t.id === "clean-temp");
    if (!tool) throw new Error("Missing cleanup");
    const script = buildScriptFromCleanups([tool]);
    expect(script).toContain('SB-Quarantine -Path "$env:TEMP\\*"');
    expect(script).not.toContain('Remove-Item -Path "$env:TEMP\\*"');
  });
  it("DISM cleanup does not make updates permanent through ResetBase", () => {
    const tool = CLEANUP_TOOLS.find((t) => t.id === "clean-dism");
    if (!tool) throw new Error("Missing cleanup");
    expect(tool.ps1.join("\n")).not.toContain("/ResetBase");
  });
  it("UAC wrapper writes a final nonce-bearing result, not launch success", () => {
    const script = native.elevatedWrapper("task.ps1", "out.log", "result.json", "abcdef123");
    expect(script).toContain("nonce='abcdef123'");
    expect(script).toContain("$Error.Count -gt 0 -or $LASTEXITCODE -ne 0");
    expect(script.indexOf("& 'task.ps1'")).toBeLessThan(script.indexOf("nonce='abcdef123'"));
  });
});
describe("Recorded frame metrics", () => {
  it("computes actual FPS, slowest 1% mean and frame time", () => {
    const text =
      "Application,MsBetweenPresents\n" +
      Array.from({ length: 99 }, () => "cs2.exe,10").join("\n") +
      "\ncs2.exe,20";
    const r = parseFrameCapture(text);
    expect(r.frames).toBe(100);
    expect(r.fps).toBeCloseTo(100000 / 1010);
    expect(r.low1).toBe(50);
    expect(r.frameMs).toBe(10.1);
    expect(r.p99Ms).toBe(20);
    expect(native.parsePresentMonCsv(text)).toEqual(r);
  });
  it("refuses mixed-game captures rather than inventing a combined FPS gain", () => {
    const text =
      "Application,MsBetweenPresents\n" +
      Array.from({ length: 100 }, (_, i) => `${i % 2 ? "cs2.exe" : "valorant.exe"},10`).join("\n");
    expect(() => parseFrameCapture(text)).toThrow("exactly one game");
  });
  it("does not compare captures from different games", () => {
    const r = parseFrameCapture(
      "Application,MsBetweenPresents\n" +
        Array.from({ length: 100 }, () => "cs2.exe,10").join("\n"),
    );
    expect(compareCaptures(r, { ...r, process: "Valorant.exe" })).toBeNull();
    expect(compareCaptures(r, { ...r, fps: 110 })).toBeCloseTo(10);
  });
});
describe("Per-game configuration", () => {
  it("accepts a CS2 gaming profile but rejects duplicate game assignments", () => {
    const row = { exe: "cs2.exe", profile: "gaming", enabled: true };
    expect(profiles.validateProfiles([row])).toEqual([row]);
    expect(() => profiles.validateProfiles([row, { ...row, exe: "CS2.exe" }])).toThrow("Duplicate");
  });
  it("automatic game profiles avoid IFEO and security-disable changes", () => {
    const script = profiles.profileScript("gaming", "snapshot.json");
    expect(script).toContain("snapshot.json");
    expect(script).not.toMatch(
      /Image File Execution Options|hypervisorlaunchtype|FeatureSettingsOverride/,
    );
  });
});
