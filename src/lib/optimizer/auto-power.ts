import { useCallback, useEffect, useRef, useState } from "react";

import { getDesktop } from "../desktop";
import { buildScanSpec } from "./tweak-state";
import { TWEAKS, type Tweak } from "./tweaks";

// =====================================================================
// Automatic battery mode (v1.4.0)
// While the laptop runs on battery, a small user-level pack is applied;
// plugging the charger back in reverts it. Only per-user (HKCU) tweaks
// are in the pack, so nothing here needs a UAC prompt.
//
// The undo does not rely on the ProgramData snapshot used by the main
// script flow (that folder needs elevation): the previous values are
// captured into a user-writable file before the first change.
// =====================================================================

export const BATTERY_AUTO_IDS = [
  "perf-disable-background-apps",
  "perf-stop-content-delivery",
  "perf-disable-animations",
  "perf-disable-widget",
];

const ENABLED_KEY = "softbit.batteryAuto.enabled";
const APPLIED_KEY = "softbit.batteryAuto.applied";
const SNAPSHOT_FILE = "battery-mode.clixml";

function batteryTweaks(): Tweak[] {
  return TWEAKS.filter((t) => BATTERY_AUTO_IDS.includes(t.id) && !t.admin);
}

/** Literal registry targets of the pack — the same parse Safety Center uses. */
function regTargets(tweaks: Tweak[]): { path: string; name: string }[] {
  const targets = new Map<string, { path: string; name: string }>();
  for (const t of tweaks) {
    for (const r of buildScanSpec(t).registry) {
      targets.set(`${r.path}::${r.name}`, { path: r.path, name: r.name });
    }
  }
  return [...targets.values()];
}

export function batteryApplyScript(tweaks: Tweak[] = batteryTweaks()): string {
  const capture = regTargets(tweaks).map(
    ({ path, name }) =>
      `  $snap['${path}::${name}'] = (Get-ItemProperty -Path '${path}' -Name '${name}' -ErrorAction SilentlyContinue).'${name}'`,
  );
  return [
    "# SoftBit Optimizer - battery mode apply",
    "$ErrorActionPreference = 'Continue'",
    "$dir = Join-Path $env:LOCALAPPDATA 'SoftBitOptimizer'",
    "New-Item -ItemType Directory -Path $dir -Force | Out-Null",
    `$file = Join-Path $dir '${SNAPSHOT_FILE}'`,
    "# Keep the original values once, so a later unplug never overwrites them.",
    "if (-not (Test-Path -LiteralPath $file)) {",
    "  $snap = @{}",
    ...capture,
    "  $snap | Export-Clixml -LiteralPath $file",
    "}",
    ...tweaks.flatMap((t) => [`# ${t.title}`, ...t.ps1]),
  ].join("\n");
}

export function batteryRevertScript(tweaks: Tweak[] = batteryTweaks()): string {
  const restore = regTargets(tweaks).map(({ path, name }) =>
    [
      `$v = $snap['${path}::${name}']`,
      `if ($null -eq $v) { Remove-ItemProperty -Path '${path}' -Name '${name}' -ErrorAction SilentlyContinue }`,
      `elseif ($v -is [int] -or $v -is [long]) { Set-ItemProperty -Path '${path}' -Name '${name}' -Value $v -Type DWord }`,
      `else { Set-ItemProperty -Path '${path}' -Name '${name}' -Value $v }`,
    ].join("\n"),
  );
  return [
    "# SoftBit Optimizer - battery mode revert",
    "$ErrorActionPreference = 'Continue'",
    `$file = Join-Path (Join-Path $env:LOCALAPPDATA 'SoftBitOptimizer') '${SNAPSHOT_FILE}'`,
    "if (-not (Test-Path -LiteralPath $file)) { Write-Host 'No battery-mode snapshot - nothing to restore.'; exit }",
    "$snap = Import-Clixml -LiteralPath $file",
    ...restore,
    "Remove-Item -LiteralPath $file -Force -ErrorAction SilentlyContinue",
  ].join("\n");
}

interface BatteryLike {
  charging: boolean;
  addEventListener?: (type: string, cb: () => void) => void;
  removeEventListener?: (type: string, cb: () => void) => void;
}

export interface BatteryAutoStatus {
  supported: boolean;
  enabled: boolean;
  charging: boolean | null;
  active: boolean;
  busy: boolean;
  message: string;
  toggle: () => void;
}

export function useBatteryAutoMode(): BatteryAutoStatus {
  const [supported, setSupported] = useState(false);
  const [enabled, setEnabled] = useState(false);
  const [charging, setCharging] = useState<boolean | null>(null);
  const [active, setActive] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const running = useRef(false);

  useEffect(() => {
    try {
      setEnabled(localStorage.getItem(ENABLED_KEY) === "1");
      setActive(localStorage.getItem(APPLIED_KEY) === "1");
    } catch {
      /* storage unavailable */
    }
  }, []);

  useEffect(() => {
    const nav = navigator as Navigator & { getBattery?: () => Promise<BatteryLike> };
    if (!nav.getBattery) return;
    let alive = true;
    let battery: BatteryLike | null = null;
    const sync = () => {
      if (alive && battery) setCharging(battery.charging);
    };
    nav
      .getBattery()
      .then((b) => {
        if (!alive) return;
        battery = b;
        setSupported(true);
        sync();
        b.addEventListener?.("chargingchange", sync);
      })
      .catch(() => setSupported(false));
    return () => {
      alive = false;
      battery?.removeEventListener?.("chargingchange", sync);
    };
  }, []);

  const run = useCallback(async (apply: boolean) => {
    const api = getDesktop();
    const tweaks = batteryTweaks();
    if (!api || !tweaks.length) return;
    running.current = true;
    setBusy(true);
    try {
      const script = apply ? batteryApplyScript(tweaks) : batteryRevertScript(tweaks);
      const result = await api.runScript({ script, admin: false });
      if (!result.ok) {
        setMessage(result.error ?? "Battery mode could not run.");
        return;
      }
      setActive(apply);
      try {
        localStorage.setItem(APPLIED_KEY, apply ? "1" : "0");
      } catch {
        /* storage unavailable */
      }
      setMessage(
        apply
          ? "Battery mode applied - background load reduced."
          : "Charger connected - battery mode reverted.",
      );
    } finally {
      running.current = false;
      setBusy(false);
    }
  }, []);

  useEffect(() => {
    if (running.current) return;
    if (!enabled) {
      if (active) void run(false);
      return;
    }
    if (charging === null) return;
    if (!charging && !active) void run(true);
    if (charging && active) void run(false);
  }, [enabled, charging, active, run]);

  const toggle = useCallback(() => {
    setEnabled((prev) => {
      const next = !prev;
      try {
        localStorage.setItem(ENABLED_KEY, next ? "1" : "0");
      } catch {
        /* storage unavailable */
      }
      setMessage(next ? "Watching the power source." : "Battery mode off.");
      return next;
    });
  }, []);

  return { supported, enabled, charging, active, busy, message, toggle };
}
