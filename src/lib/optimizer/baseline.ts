import type { DesktopStats } from "@/lib/desktop";
import type { SystemInfo } from "./system";

// =====================================================================
// Before / after measurement.
// Only numbers the app can actually read are compared — no FPS estimate and
// no invented score. A browser build cannot read system RAM or CPU, so it
// reports nothing instead of a made-up value.
// =====================================================================

export interface Snapshot {
  ts: number;
  source: "desktop" | "browser";
  ramFreeGB: number | null;
  ramUsedPct: number | null;
  cpuLoad: number | null;
  diskBusy: number | null;
  diskFreeGB: number | null;
  batteryPct: number | null;
}

export interface MetricDelta {
  key: keyof Omit<Snapshot, "ts" | "source">;
  label: string;
  unit: "GB" | "%";
  before: number;
  after: number;
  /** Which direction is an improvement for this metric. */
  better: "higher" | "lower";
  verdict: "better" | "worse" | "flat";
}

const EMPTY: Omit<Snapshot, "ts" | "source"> = {
  ramFreeGB: null,
  ramUsedPct: null,
  cpuLoad: null,
  diskBusy: null,
  diskFreeGB: null,
  batteryPct: null,
};

export function buildSnapshot(stats: DesktopStats | null, info: SystemInfo | null): Snapshot {
  if (stats && !stats.error) {
    const ramUsedPct =
      stats.ramTotalGB && stats.ramFreeGB != null
        ? ((stats.ramTotalGB - stats.ramFreeGB) / stats.ramTotalGB) * 100
        : null;
    const diskFreeGB =
      stats.disks && stats.disks.length > 0
        ? stats.disks.reduce((sum, d) => sum + d.Free, 0)
        : null;
    return {
      ts: Date.now(),
      source: "desktop",
      ramFreeGB: stats.ramFreeGB ?? null,
      ramUsedPct,
      cpuLoad: stats.cpuLoad ?? null,
      diskBusy: stats.diskBusy ?? null,
      diskFreeGB,
      batteryPct: stats.battery ? Math.round(stats.battery.level * 100) : null,
    };
  }
  return {
    ts: Date.now(),
    source: "browser",
    ...EMPTY,
    batteryPct: info?.battery.supported ? Math.round(info.battery.level * 100) : null,
  };
}

const METRICS: {
  key: MetricDelta["key"];
  label: string;
  unit: MetricDelta["unit"];
  better: "higher" | "lower";
  tolerance: number;
}[] = [
  { key: "ramFreeGB", label: "Free RAM", unit: "GB", better: "higher", tolerance: 0.2 },
  { key: "ramUsedPct", label: "RAM in use", unit: "%", better: "lower", tolerance: 2 },
  { key: "cpuLoad", label: "CPU load", unit: "%", better: "lower", tolerance: 3 },
  { key: "diskBusy", label: "Disk activity", unit: "%", better: "lower", tolerance: 3 },
  { key: "diskFreeGB", label: "Free disk space", unit: "GB", better: "higher", tolerance: 0.1 },
  { key: "batteryPct", label: "Battery level", unit: "%", better: "higher", tolerance: 0 },
];

/** Metrics present in both snapshots, with the direction of the change. */
export function compareSnapshots(before: Snapshot, after: Snapshot): MetricDelta[] {
  const rows: MetricDelta[] = [];
  for (const m of METRICS) {
    const a = before[m.key];
    const b = after[m.key];
    if (a == null || b == null) continue;
    const diff = b - a;
    const improved = m.better === "higher" ? diff > 0 : diff < 0;
    rows.push({
      key: m.key,
      label: m.label,
      unit: m.unit,
      before: a,
      after: b,
      better: m.better,
      verdict: Math.abs(diff) < m.tolerance ? "flat" : improved ? "better" : "worse",
    });
  }
  return rows;
}

export function formatValue(value: number, unit: MetricDelta["unit"]): string {
  return unit === "GB" ? `${value.toFixed(1)} GB` : `${Math.round(value)}%`;
}

export function formatChange(delta: MetricDelta): string {
  const diff = delta.after - delta.before;
  const sign = diff > 0 ? "+" : "";
  return delta.unit === "GB" ? `${sign}${diff.toFixed(1)} GB` : `${sign}${Math.round(diff)}%`;
}
