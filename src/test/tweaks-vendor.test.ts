import { describe, expect, it } from "vitest";

import { GAME_PRESETS } from "@/lib/optimizer/game-presets";
import { recommendTweaks } from "@/lib/optimizer/recommend";
import { buildRevertScript, canRevert } from "@/lib/optimizer/script";
import { buildScanSpec } from "@/lib/optimizer/tweak-state";
import { buildHardwareProfile, detectGpuVendor, tweakFits } from "@/lib/optimizer/tweak-match";
import { TWEAKS } from "@/lib/optimizer/tweaks";
import {
  BATTERY_AUTO_IDS,
  batteryApplyScript,
  batteryRevertScript,
} from "@/lib/optimizer/auto-power";

const VENDOR_IDS = [
  "gpu-nv-fts-telemetry-off",
  "gpu-nv-disable-dynamic-pstate",
  "gpu-amd-ulps-off",
  "gpu-amd-vari-bright-off",
];

const FORBIDDEN = ["game-cpu-priority-ifeo", "perf-disable-vbs", "game-mitigations-off"];

function tweak(id: string) {
  const t = TWEAKS.find((row) => row.id === id);
  if (!t) throw new Error(`Missing tweak ${id}`);
  return t;
}

describe("vendor tweaks", () => {
  it("are part of the catalog and locked to a vendor", () => {
    for (const id of VENDOR_IDS) expect(tweak(id).vendor, id).toBeDefined();
    expect(tweak("gpu-nv-fts-telemetry-off").vendor).toBe("nvidia");
    expect(tweak("gpu-amd-ulps-off").vendor).toBe("amd");
  });

  it("can be verified from literal registry writes and undone", () => {
    for (const id of VENDOR_IDS) {
      const spec = buildScanSpec(tweak(id));
      expect(spec.complete, id).toBe(true);
      expect(spec.registry.length, id).toBeGreaterThan(0);
      expect(canRevert(tweak(id)), id).toBe(true);
      expect(buildRevertScript([tweak(id)]), id).toContain(`SB-Restore '${id}'`);
    }
  });
});

describe("hardware matching", () => {
  it("detects the GPU vendor from a driver string", () => {
    expect(detectGpuVendor("NVIDIA GeForce RTX 4070")).toBe("nvidia");
    expect(detectGpuVendor("AMD Radeon RX 7800 XT")).toBe("amd");
    expect(detectGpuVendor("Intel(R) UHD Graphics 630")).toBe("intel");
    expect(detectGpuVendor("Microsoft Basic Render Driver")).toBeNull();
    expect(detectGpuVendor(null)).toBeNull();
  });

  it("hides the other vendor's tweaks but never hides them on unknown hardware", () => {
    const nvidia = buildHardwareProfile({
      gpuName: "NVIDIA GeForce RTX 3060",
      os: "Windows 11 Pro",
    });
    const amd = buildHardwareProfile({ gpuName: "AMD Radeon RX 6700 XT" });
    const unknown = buildHardwareProfile({});
    expect(tweakFits(tweak("gpu-nv-fts-telemetry-off"), nvidia)).toBe(true);
    expect(tweakFits(tweak("gpu-amd-ulps-off"), nvidia)).toBe(false);
    expect(tweakFits(tweak("gpu-amd-ulps-off"), amd)).toBe(true);
    expect(tweakFits(tweak("gpu-nv-fts-telemetry-off"), unknown)).toBe(true);
    expect(nvidia.windows11).toBe(true);
  });
});

describe("game profiles", () => {
  it("only reference existing tweaks", () => {
    const ids = new Set(TWEAKS.map((t) => t.id));
    for (const g of GAME_PRESETS) {
      expect(g.tweakIds.length, g.id).toBeGreaterThan(3);
      for (const id of g.tweakIds) expect(ids.has(id), `${g.id} -> ${id}`).toBe(true);
    }
  });

  it("have unique ids and stay away from anti-cheat-risky changes", () => {
    const ids = GAME_PRESETS.map((g) => g.id);
    expect(ids.filter((id, i) => ids.indexOf(id) !== i)).toEqual([]);
    for (const g of GAME_PRESETS) {
      for (const forbidden of FORBIDDEN) expect(g.tweakIds).not.toContain(forbidden);
    }
  });
});

describe("smart picks", () => {
  it("never suggests advanced, applied or wrong-vendor tweaks", () => {
    const hw = buildHardwareProfile({ gpuName: "AMD Radeon RX 7600", hasBattery: true });
    const picks = recommendTweaks(hw, new Set(["game-mode-on"]));
    expect(picks.length).toBeGreaterThan(0);
    expect(picks.length).toBeLessThanOrEqual(6);
    for (const t of picks) {
      expect(t.risk).not.toBe("advanced");
      expect(t.id).not.toBe("game-mode-on");
      expect(t.vendor === "nvidia").toBe(false);
    }
  });

  it("prefers the detected vendor's own tweaks", () => {
    const hw = buildHardwareProfile({ gpuName: "NVIDIA GeForce RTX 4070" });
    expect(recommendTweaks(hw, new Set()).some((t) => t.vendor === "nvidia")).toBe(true);
    // with no detected card there is nothing to personalise, so nothing card-specific is suggested
    expect(recommendTweaks(buildHardwareProfile({}), new Set()).some((t) => t.vendor)).toBe(false);
  });
});

describe("automatic battery mode", () => {
  it("uses per-user tweaks only, so it never needs elevation", () => {
    for (const id of BATTERY_AUTO_IDS) {
      const t = tweak(id);
      expect(t.admin, id).toBe(false);
      expect(t.ps1.join("\n"), id).not.toMatch(/HKLM|powercfg|Set-Service/);
    }
  });

  it("snapshots the previous values in a user-writable file", () => {
    const apply = batteryApplyScript();
    expect(apply).toContain("battery-mode.clixml");
    expect(apply).toContain("$env:LOCALAPPDATA");
    expect(apply).toContain("Export-Clixml");
    expect(apply).toContain("HKCU:");
    const revert = batteryRevertScript();
    expect(revert).toContain("Import-Clixml");
    expect(revert).toContain("Remove-ItemProperty");
  });
});
