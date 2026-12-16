import { describe, expect, it } from "vitest";

import { buildSnapshot, compareSnapshots, formatChange } from "@/lib/optimizer/baseline";
import { findConflicts, keepFirst } from "@/lib/optimizer/conflicts";
import { recommendTweaks } from "@/lib/optimizer/recommend";
import { diagnoseStartup, summarizeStartup } from "@/lib/optimizer/startup-diagnostics";
import { FIT_RULES, fitWarning, fitsHardware } from "@/lib/optimizer/tweak-fit";
import { buildHardwareProfile } from "@/lib/optimizer/tweak-match";
import { TWEAKS } from "@/lib/optimizer/tweaks";

const win11Desktop = buildHardwareProfile({ os: "Windows 11 Pro", ramGB: 32 });
const win10LowRam = buildHardwareProfile({ os: "Windows 10 Pro", ramGB: 8 });
const laptop = buildHardwareProfile({ os: "Windows 11 Home", hasBattery: true, ramGB: 16 });

function at<T>(rows: T[], index: number): T {
  const row = rows[index];
  if (!row) throw new Error(`missing row ${index}`);
  return row;
}

describe("selection conflicts", () => {
  it("reports nothing for an empty or single-tweak selection", () => {
    expect(findConflicts([])).toEqual([]);
    expect(findConflicts(["perf-menu-delay"])).toEqual([]);
  });

  it("catches two DNS providers", () => {
    const conflicts = findConflicts(["net-cloudflare-dns", "net-google-dns"]);
    expect(conflicts).toHaveLength(1);
    expect(at(conflicts, 0).kind).toBe("exclusive");
    expect(at(conflicts, 0).ids).toEqual(["net-cloudflare-dns", "net-google-dns"]);
  });

  it("catches two tweaks writing different values to one setting", () => {
    const conflicts = findConflicts(["perf-network-throttling", "perf-io-priority"]);
    const clash = conflicts.find((c) => c.label.includes("SystemResponsiveness"));
    expect(clash, "registry clash").toBeDefined();
    expect(clash?.kind).toBe("exclusive");
    expect(clash?.ids).toEqual(["perf-network-throttling", "perf-io-priority"]);
  });

  it("collapses identical writes into one harmless overlap", () => {
    const conflicts = findConflicts(["perf-stop-content-delivery", "priv-disable-tailored"]);
    expect(conflicts).toHaveLength(1);
    expect(at(conflicts, 0).kind).toBe("duplicate");
  });

  it("keeps the first tweak of a conflict", () => {
    const conflict = at(findConflicts(["net-cloudflare-dns", "net-quad9-dns"]), 0);
    const next = keepFirst(
      new Set(["net-cloudflare-dns", "net-quad9-dns", "perf-menu-delay"]),
      conflict,
    );
    expect(next).toEqual(["net-cloudflare-dns", "perf-menu-delay"]);
  });
});

describe("hardware fit rules", () => {
  it("only references tweaks that exist", () => {
    const ids = new Set(TWEAKS.map((t) => t.id));
    for (const id of Object.keys(FIT_RULES)) expect(ids.has(id), id).toBe(true);
  });

  it("blocks a 16 GB tweak on a small machine but keeps it on a big one", () => {
    const tweak = { id: "game-memory-compression-off" };
    expect(fitWarning(tweak, win10LowRam)).toContain("16 GB");
    expect(fitWarning(tweak, win11Desktop)).toBeNull();
  });

  it("never blocks on unknown RAM or an ambiguous OS", () => {
    const unknown = buildHardwareProfile({});
    expect(fitsHardware({ id: "game-memory-compression-off" }, unknown)).toBe(true);
    expect(fitsHardware({ id: "perf-disable-widget" }, unknown)).toBe(true);
    expect(win11Desktop.windows10).toBe(false);
    expect(buildHardwareProfile({ os: "Windows 10/11" }).windows10).toBe(false);
  });

  it("flags Windows 11 tweaks on Windows 10 and desktop-only tweaks on a laptop", () => {
    expect(fitWarning({ id: "perf-disable-widget" }, win10LowRam)).toBe("Windows 11 only.");
    expect(fitWarning({ id: "perf-disable-widget" }, win11Desktop)).toBeNull();
    expect(fitWarning({ id: "perf-ultimate-power" }, laptop)).toContain("laptop");
    expect(fitWarning({ id: "perf-ultimate-power" }, win11Desktop)).toBeNull();
  });

  it("keeps smart picks free of tweaks that do not fit", () => {
    for (const hw of [win10LowRam, win11Desktop, laptop]) {
      for (const pick of recommendTweaks(hw, new Set())) {
        expect(fitWarning(pick, hw), pick.id).toBeNull();
      }
    }
  });
});

describe("before / after snapshot", () => {
  it("reports no system numbers without the desktop app", () => {
    const snapshot = buildSnapshot(null, null);
    expect(snapshot.source).toBe("browser");
    expect(snapshot.ramFreeGB).toBeNull();
    expect(snapshot.cpuLoad).toBeNull();
  });

  it("compares only metrics both readings have", () => {
    const before = { ...buildSnapshot(null, null), ramFreeGB: 5, cpuLoad: 20, diskBusy: 40 };
    const after = { ...buildSnapshot(null, null), ramFreeGB: 8, cpuLoad: 45, diskFreeGB: 10 };
    const rows = compareSnapshots(before, after);
    expect(rows.map((r) => r.key)).toEqual(["ramFreeGB", "cpuLoad"]);
    expect(at(rows, 0).verdict).toBe("better");
    expect(at(rows, 1).verdict).toBe("worse");
    expect(formatChange(at(rows, 0))).toBe("+3.0 GB");
    expect(formatChange(at(rows, 1))).toBe("+25%");
  });

  it("treats a change inside the tolerance as flat", () => {
    const before = { ...buildSnapshot(null, null), cpuLoad: 20 };
    const after = { ...buildSnapshot(null, null), cpuLoad: 21 };
    expect(at(compareSnapshots(before, after), 0).verdict).toBe("flat");
  });
});

describe("startup diagnostics", () => {
  it("keeps security software and drivers", () => {
    expect(
      diagnoseStartup({ name: "Windows Security", command: "SecurityHealthSystray.exe" }).verdict,
    ).toBe("keep");
    expect(
      diagnoseStartup({ name: "NVIDIA App", command: "C:\\NVIDIA\\nvidia app.exe" }).verdict,
    ).toBe("keep");
  });

  it("flags updaters, launchers and trialware", () => {
    expect(
      diagnoseStartup({ name: "CCleaner Update Service", command: "CCUpdate.exe" }).verdict,
    ).toBe("review");
    expect(diagnoseStartup({ name: "Spotify", command: "C:\\Spotify\\Spotify.exe" }).verdict).toBe(
      "review",
    );
    expect(
      diagnoseStartup({ name: "McAfee WebAdvisor", command: "mcafeewebadvisor.exe" }).verdict,
    ).toBe("review");
  });

  it("counts only enabled entries", () => {
    const items = [
      { name: "Steam", command: "steam.exe" },
      { name: "NVIDIA App", command: "nvidia app.exe" },
      { name: "SomeTool", command: "sometool.exe" },
      { name: "Spotify", command: "spotify.exe", disabled: true },
    ];
    expect(summarizeStartup(items)).toEqual({ enabled: 3, review: 1, keep: 1 });
  });
});
