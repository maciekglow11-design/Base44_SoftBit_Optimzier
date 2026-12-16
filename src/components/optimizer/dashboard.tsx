import { useEffect, useMemo, useRef, useState } from "react";
import {
  Activity,
  BatteryCharging,
  BatteryFull,
  BatteryLow,
  BatteryMedium,
  Cpu,
  Gauge,
  Globe,
  HardDrive,
  MemoryStick,
  MonitorSmartphone,
  Play,
  Sparkles,
  Wifi,
  Zap,
} from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { cn } from "@/lib/utils";
import { formatBytes, formatUptime, useSystemInfo } from "@/lib/optimizer/system";
import { useDesktopStats, type StatSample } from "@/lib/optimizer/desktop-hooks";
import { formatUptimeSec } from "@/lib/desktop";
import { Panel, EmptyState } from "./bits";
import { BaselinePanel } from "./baseline-panel";

// ---------------------------------------------------------------------
// Health score heuristic
// ---------------------------------------------------------------------

function computeHealth(info: NonNullable<ReturnType<typeof useSystemInfo>["info"]>): {
  score: number;
  grade: string;
  factors: { label: string; points: number; max: number; ok: boolean }[];
} {
  const factors: { label: string; points: number; max: number; ok: boolean }[] = [];

  const cores = info.cpuCores;
  const corePts = cores >= 12 ? 25 : cores >= 8 ? 22 : cores >= 6 ? 18 : cores >= 4 ? 14 : 8;
  factors.push({ label: `CPU threads (${cores})`, points: corePts, max: 25, ok: cores >= 6 });

  const ram = info.deviceMemoryGB;
  const ramPts =
    ram == null ? 12 : ram >= 32 ? 20 : ram >= 16 ? 18 : ram >= 8 ? 15 : ram >= 4 ? 10 : 6;
  const ramMax = 20;
  factors.push({
    label: ram == null ? "RAM (unknown to browser)" : `RAM (~${ram} GB)`,
    points: ramPts,
    max: ramMax,
    ok: (ram ?? 8) >= 8,
  });

  factors.push({
    label: "Display",
    points: info.screen.width >= 1920 ? 10 : info.screen.width >= 1366 ? 8 : 5,
    max: 10,
    ok: info.screen.width >= 1366,
  });

  factors.push({
    label: "Network",
    points:
      info.connection?.effectiveType === "4g" || info.connection?.effectiveType === "5g" ? 12 : 7,
    max: 12,
    ok:
      (info.connection?.effectiveType ?? "4g") !== "2g" &&
      (info.connection?.effectiveType ?? "") !== "slow-2g",
  });

  if (info.battery.supported) {
    factors.push({
      label: `Battery ${Math.round(info.battery.level * 100)}%${info.battery.charging ? " (charging)" : ""}`,
      points: info.battery.level > 0.2 || info.battery.charging ? 8 : 3,
      max: 8,
      ok: info.battery.level > 0.2 || info.battery.charging,
    });
  }

  if (info.storage) {
    const pct = info.storage.used / info.storage.total;
    factors.push({
      label: `Storage ${Math.round(pct * 100)}% used`,
      points: pct < 0.5 ? 10 : pct < 0.75 ? 7 : pct < 0.9 ? 4 : 1,
      max: 10,
      ok: pct < 0.85,
    });
  } else {
    factors.push({ label: "Storage", points: 8, max: 10, ok: true });
  }

  const score = Math.min(
    100,
    factors.reduce((s, f) => s + f.points, 0),
  );
  const grade =
    score >= 85 ? "Excellent" : score >= 70 ? "Good" : score >= 50 ? "Fair" : "Needs work";
  return { score, grade, factors };
}

function gradeColor(score: number): string {
  if (score >= 70) return "text-success";
  if (score >= 50) return "text-warning";
  return "text-destructive";
}

// ---------------------------------------------------------------------
// Sparkline
// ---------------------------------------------------------------------

function MemorySparkline({ history }: { history: { used: number; total: number; ts: number }[] }) {
  const w = 560;
  const h = 80;
  const pad = 4;

  const points = useMemo(() => {
    if (history.length < 2) return "";
    const max = Math.max(...history.map((s) => s.used), 1);
    return history
      .map((s, i) => {
        const x = pad + (i / (history.length - 1)) * (w - pad * 2);
        const y = h - pad - (s.used / max) * (h - pad * 2);
        return `${x.toFixed(1)},${y.toFixed(1)}`;
      })
      .join(" ");
  }, [history]);

  const area = points
    ? `M${points.replaceAll(" ", " L")} L${w - pad},${h - pad} L${pad},${h - pad} Z`
    : "";
  const line = points ? `M${points.replaceAll(" ", " L")}` : "";

  if (!points) {
    return (
      <div className="flex h-20 items-center justify-center text-xs text-muted-foreground">
        Collecting samples… (Chromium browsers only)
      </div>
    );
  }

  return (
    <svg viewBox={`0 0 ${w} ${h}`} className="h-20 w-full" preserveAspectRatio="none">
      <defs>
        <linearGradient id="memfill" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="var(--success)" stopOpacity="0.35" />
          <stop offset="100%" stopColor="var(--success)" stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d={area.replaceAll("L", " L")} fill="url(#memfill)" />
      <path d={line.replaceAll("M", " M")} fill="none" stroke="var(--success)" strokeWidth="1.5" />
    </svg>
  );
}

function MetricSparkline({
  history,
  pick,
  color = "var(--success)",
  label,
}: {
  history: StatSample[];
  pick: (s: StatSample) => number;
  color?: string;
  label: string;
}) {
  const w = 560;
  const h = 80;
  const pad = 4;

  const points = useMemo(() => {
    if (history.length < 2) return "";
    return history
      .map((s, i) => {
        const x = pad + (i / (history.length - 1)) * (w - pad * 2);
        const y = h - pad - (Math.min(100, Math.max(0, pick(s))) / 100) * (h - pad * 2);
        return `${x.toFixed(1)},${y.toFixed(1)}`;
      })
      .join(" ");
  }, [history, pick]);

  if (!points) {
    return (
      <div className="flex h-20 items-center justify-center text-xs text-muted-foreground">
        Collecting samples…
      </div>
    );
  }

  const line = `M${points.replaceAll(" ", " L")}`;
  const area = `${line} L${w - pad},${h - pad} L${pad},${h - pad} Z`;

  return (
    <svg viewBox={`0 0 ${w} ${h}`} className="h-20 w-full" preserveAspectRatio="none">
      <defs>
        <linearGradient id={`fill-${label}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={color} stopOpacity="0.3" />
          <stop offset="100%" stopColor={color} stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d={area} fill={`url(#fill-${label})`} />
      <path d={line} fill="none" stroke={color} strokeWidth="1.5" />
    </svg>
  );
}

function DesktopTelemetry({
  stats,
  history,
}: {
  stats: NonNullable<ReturnType<typeof useDesktopStats>["stats"]>;
  history: StatSample[];
}) {
  const ramUsed =
    stats.ramTotalGB != null && stats.ramFreeGB != null ? stats.ramTotalGB - stats.ramFreeGB : null;
  const ramPct = stats.ramTotalGB && ramUsed != null ? (ramUsed / stats.ramTotalGB) * 100 : null;

  const tiles = [
    {
      icon: <Cpu className="h-4 w-4" />,
      label: "CPU",
      value: stats.cpuName ?? "?",
      sub: `${stats.cpuCores}c/${stats.cpuThreads}t`,
    },
    {
      icon: <MemoryStick className="h-4 w-4" />,
      label: "RAM",
      value:
        ramUsed != null && stats.ramTotalGB
          ? `${ramUsed.toFixed(1)} / ${stats.ramTotalGB} GB`
          : "?",
      sub: ramPct != null ? `${ramPct.toFixed(0)}% used` : "",
    },
    {
      icon: <MonitorSmartphone className="h-4 w-4" />,
      label: "GPU",
      value: stats.gpuName ?? "?",
      sub: stats.gpuVramGB ? `${stats.gpuVramGB} GB VRAM` : "",
    },
    {
      icon: <HardDrive className="h-4 w-4" />,
      label: "OS",
      value: stats.osCaption ?? "?",
      sub: `build ${stats.osBuild}`,
    },
    {
      icon: <Gauge className="h-4 w-4" />,
      label: "Uptime",
      value: stats.uptimeSec != null ? formatUptimeSec(stats.uptimeSec) : "?",
      sub: stats.hostname ?? "",
    },
    {
      icon: <Wifi className="h-4 w-4" />,
      label: "Network",
      value: stats.network?.name ?? "?",
      sub: stats.network?.speed ?? "",
    },
  ];

  return (
    <div className="grid gap-5">
      <div className="grid gap-5 lg:grid-cols-2">
        <Panel
          title="CPU Load"
          subtitle="Real processor utilization, sampled every 3s"
          icon={<Cpu className="h-4 w-4" />}
        >
          <div className="mb-1 flex items-baseline justify-between">
            <span
              className={cn(
                "text-3xl font-bold tabular-nums",
                (stats.cpuLoad ?? 0) > 85
                  ? "text-destructive"
                  : (stats.cpuLoad ?? 0) > 60
                    ? "text-warning"
                    : "text-success",
              )}
            >
              {stats.cpuLoad ?? "—"}%
            </span>
            <span className="text-xs text-muted-foreground">current</span>
          </div>
          <MetricSparkline
            history={history}
            pick={(s) => s.cpu}
            color="var(--success)"
            label="cpu"
          />
        </Panel>
        <Panel
          title="Memory Load"
          subtitle="Physical RAM usage, sampled every 3s"
          icon={<MemoryStick className="h-4 w-4" />}
        >
          <div className="mb-1 flex items-baseline justify-between">
            <span
              className={cn(
                "text-3xl font-bold tabular-nums",
                (ramPct ?? 0) > 90
                  ? "text-destructive"
                  : (ramPct ?? 0) > 75
                    ? "text-warning"
                    : "text-success",
              )}
            >
              {ramPct != null ? `${ramPct.toFixed(0)}%` : "—"}
            </span>
            <span className="text-xs text-muted-foreground">
              {ramUsed != null && stats.ramTotalGB
                ? `${ramUsed.toFixed(1)} / ${stats.ramTotalGB} GB`
                : ""}
            </span>
          </div>
          <MetricSparkline
            history={history}
            pick={(s) => s.ramPct}
            color="var(--primary)"
            label="ram"
          />
        </Panel>
      </div>

      <Panel
        title="Real System"
        subtitle="Live data from the OS via the desktop app"
        icon={<Gauge className="h-4 w-4" />}
      >
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-6">
          {tiles.map((t) => (
            <div key={t.label} className="rounded-lg border border-border/60 bg-muted/20 p-3">
              <div className="flex items-center gap-1.5 text-muted-foreground">
                {t.icon}
                <span className="text-[10px] font-medium uppercase tracking-wider">{t.label}</span>
              </div>
              <div className="mt-1.5 truncate text-xs font-semibold" title={t.value}>
                {t.value}
              </div>
              {t.sub && (
                <div className="mt-0.5 truncate text-[10px] text-muted-foreground" title={t.sub}>
                  {t.sub}
                </div>
              )}
            </div>
          ))}
        </div>
        {stats.disks && stats.disks.length > 0 && (
          <div className="mt-4">
            <div className="mb-2 text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
              Drives
            </div>
            <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
              {stats.disks.map((d) => {
                const pct = d.Size > 0 ? ((d.Size - d.Free) / d.Size) * 100 : 0;
                return (
                  <div
                    key={d.DeviceID}
                    className="rounded-lg border border-border/60 bg-muted/20 p-3"
                  >
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-mono font-semibold">{d.DeviceID}</span>
                      <span
                        className={cn(
                          "font-mono tabular-nums",
                          pct > 90
                            ? "text-destructive"
                            : pct > 75
                              ? "text-warning"
                              : "text-muted-foreground",
                        )}
                      >
                        {pct.toFixed(0)}%
                      </span>
                    </div>
                    <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-muted">
                      <div
                        className={cn(
                          "h-full rounded-full",
                          pct > 90 ? "bg-destructive" : pct > 75 ? "bg-warning" : "bg-success",
                        )}
                        style={{ width: `${Math.min(100, pct)}%` }}
                      />
                    </div>
                    <div className="mt-1.5 text-[10px] text-muted-foreground">
                      {d.Free.toFixed(0)} GB free of {d.Size.toFixed(0)} GB
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
        {stats.battery && (
          <div className="mt-3 text-[11px] text-muted-foreground">
            Battery: {Math.round(stats.battery.level * 100)}%{" "}
            {stats.battery.charging ? "· charging" : "· discharging"}
          </div>
        )}
      </Panel>
    </div>
  );
}

// ---------------------------------------------------------------------
// Main dashboard
// ---------------------------------------------------------------------

export function Dashboard({ onNavigate }: { onNavigate: (view: string) => void }) {
  const { info, memoryHistory } = useSystemInfo();
  const desktop = useDesktopStats(3000);

  if (!info) {
    return (
      <div className="grid gap-4">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="h-28 animate-pulse rounded-xl bg-muted/40" />
        ))}
      </div>
    );
  }

  const health = computeHealth(info);
  const memPct = info.memory ? Math.round((info.memory.used / info.memory.limit) * 100) : null;

  const BatteryIcon =
    info.battery.level > 0.75 ? BatteryFull : info.battery.level > 0.3 ? BatteryMedium : BatteryLow;

  const specs: { icon: React.ReactNode; label: string; value: string; sub?: string }[] = [
    {
      icon: <Cpu className="h-4 w-4" />,
      label: "CPU",
      value: `${info.cpuCores} threads`,
      sub: "hardwareConcurrency",
    },
    {
      icon: <MemoryStick className="h-4 w-4" />,
      label: "Memory",
      value: info.deviceMemoryGB ? `~${info.deviceMemoryGB} GB` : "N/A",
      sub: "deviceMemory estimate",
    },
    {
      icon: <MonitorSmartphone className="h-4 w-4" />,
      label: "Display",
      value: `${info.screen.width}×${info.screen.height}`,
      sub: `@${info.screen.dpr}x DPR`,
    },
    {
      icon: <Globe className="h-4 w-4" />,
      label: "OS",
      value: info.os,
      sub: `${info.browser} ${info.browserVersion}`,
    },
    {
      icon: info.battery.supported ? (
        <BatteryCharging className="h-4 w-4" />
      ) : (
        <BatteryIcon className="h-4 w-4" />
      ),
      label: "Battery",
      value: info.battery.supported ? `${Math.round(info.battery.level * 100)}%` : "No battery",
      sub: info.battery.supported
        ? info.battery.charging
          ? "charging"
          : "discharging"
        : "desktop",
    },
    {
      icon: <Wifi className="h-4 w-4" />,
      label: "Network",
      value: info.connection?.effectiveType?.toUpperCase() ?? "—",
      sub: info.connection ? `${info.connection.downlink} Mbps ↓` : "unknown",
    },
    {
      icon: <HardDrive className="h-4 w-4" />,
      label: "Storage",
      value: info.storage
        ? `${formatBytes(info.storage.used)} / ${formatBytes(info.storage.total)}`
        : "—",
      sub: info.storage
        ? `${Math.round((info.storage.used / info.storage.total) * 100)}% used (estimate)`
        : "unavailable",
    },
    {
      icon: <Gauge className="h-4 w-4" />,
      label: "Session",
      value: formatUptime(),
      sub: info.gpuRenderer ? info.gpuRenderer.slice(0, 42) : "this browser tab",
    },
  ];

  return (
    <div className="grid gap-5">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-border pb-5">
        <div>
          <p className="mb-2 text-xs font-medium text-warning">CLOSED BETA</p>
          <h2 className="text-2xl font-semibold">SoftBit Optimizer</h2>
          <p className="mt-2 text-sm text-muted-foreground">System overview</p>
        </div>
        <Button variant="outline" onClick={() => onNavigate("safety")}>
          Safety Center
        </Button>
      </div>
      {desktop.error && (
        <p className="text-sm text-destructive" role="alert">
          {desktop.error}
        </p>
      )}
      {/* Hero */}
      <div className="grid gap-5 lg:grid-cols-3">
        <Panel
          title="System Health"
          subtitle="Browser-detectable score — heuristic estimate"
          icon={<Sparkles className="h-4 w-4" />}
          className="lg:col-span-1"
        >
          <div className="flex flex-col items-center py-2">
            <div
              className={cn(
                "text-6xl font-bold tabular-nums tracking-tight",
                gradeColor(health.score),
              )}
            >
              {health.score}
            </div>
            <div className="mt-1 text-sm font-medium text-muted-foreground">{health.grade}</div>
            <Progress value={health.score} className="mt-4 h-2 w-full" />
            <ul className="mt-5 w-full space-y-2">
              {health.factors.map((f) => (
                <li key={f.label} className="flex items-center justify-between text-xs">
                  <span className="text-muted-foreground">{f.label}</span>
                  <span
                    className={cn("font-mono tabular-nums", f.ok ? "text-success" : "text-warning")}
                  >
                    {f.points}/{f.max}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        </Panel>

        <Panel
          title="Tab Memory Usage"
          subtitle={
            info.memory
              ? `${formatBytes(info.memory.used)} of ${formatBytes(info.memory.limit)} heap (Chromium)`
              : "performance.memory unavailable in this browser"
          }
          icon={<Activity className="h-4 w-4" />}
          className="lg:col-span-2"
        >
          {info.memory ? (
            <>
              <MemorySparkline history={memoryHistory} />
              <div className="mt-2 flex items-center justify-between text-[11px] text-muted-foreground">
                <span>last ~2 min</span>
                {memPct != null && <span>peak-ish: {memPct}% of heap limit</span>}
              </div>
            </>
          ) : (
            <EmptyState
              icon={<MemoryStick className="h-8 w-8" />}
              title="No memory API"
              hint="This browser doesn't expose JS heap stats. Try Chrome or Edge."
            />
          )}
        </Panel>
      </div>

      {/* Real OS telemetry (desktop app only) */}
      {desktop.stats && <DesktopTelemetry stats={desktop.stats} history={desktop.history} />}

      {/* Before / after comparison */}
      <BaselinePanel stats={desktop.stats} info={info} />

      {/* Spec grid */}
      <Panel
        title="Detected System"
        subtitle="What this browser can see about your machine"
        icon={<Cpu className="h-4 w-4" />}
      >
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {specs.map((s) => (
            <div key={s.label} className="rounded-lg border border-border/60 bg-muted/20 p-3">
              <div className="flex items-center gap-1.5 text-muted-foreground">
                {s.icon}
                <span className="text-[10px] font-medium uppercase tracking-wider">{s.label}</span>
              </div>
              <div className="mt-1.5 truncate text-sm font-semibold" title={s.value}>
                {s.value}
              </div>
              {s.sub && (
                <div className="mt-0.5 truncate text-[11px] text-muted-foreground" title={s.sub}>
                  {s.sub}
                </div>
              )}
            </div>
          ))}
        </div>
        <div className="mt-3 flex flex-wrap gap-2 text-[11px]">
          <Badge variant="secondary" className="font-normal">
            {info.language}
          </Badge>
          <Badge variant="secondary" className="font-normal">
            {info.timezone}
          </Badge>
          <Badge variant={info.online ? "default" : "destructive"} className="font-normal">
            {info.online ? "Online" : "Offline"}
          </Badge>
          {info.maxTouchPoints > 0 && (
            <Badge variant="secondary" className="font-normal">
              Touch: {info.maxTouchPoints} points
            </Badge>
          )}
          {!info.isWindows && (
            <Badge variant="outline" className="border-warning/40 font-normal text-warning">
              Scripts target Windows — tweaks may not apply on {info.os}
            </Badge>
          )}
        </div>
      </Panel>

      <div className="border-t border-border py-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h3 className="text-sm font-semibold">Windows configuration</h3>
            <p className="mt-1 text-xs text-muted-foreground">
              {desktop.isDesktop
                ? "Read-only registry and service verification is available."
                : "Browser preview — Windows settings cannot be read or changed."}
            </p>
          </div>
          <Button onClick={() => onNavigate("safety")}>
            <Activity className="h-4 w-4" /> Verify system settings
          </Button>
        </div>
      </div>
    </div>
  );
}
