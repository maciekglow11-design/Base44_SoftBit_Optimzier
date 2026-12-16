import type { HardwareProfile } from "./tweak-match";

// =====================================================================
// Hardware fit rules — the catalog is written for Windows in general, but a
// handful of tweaks only pay off (or only exist) on a specific machine.
// Rules are explicit and few: a wrong guess would hide a working tweak, so
// anything that cannot be detected reliably stays out of this list.
// =====================================================================

export interface FitRule {
  /** Below this much RAM the tweak costs more than it gives. */
  minRamGB?: number;
  /** Windows 11 only — flagged when the OS positively says Windows 10. */
  win11Only?: boolean;
  /** Written for desktops; on a laptop the battery cost outweighs the gain. */
  desktopOnly?: boolean;
  why: string;
}

export const FIT_RULES: Record<string, FitRule> = {
  "game-memory-compression-off": {
    minRamGB: 16,
    why: "Needs 16 GB RAM — on a smaller machine turning off memory compression causes swapping.",
  },
  "perf-keep-kernel-in-ram": {
    minRamGB: 16,
    why: "Needs 16 GB RAM — pinning the kernel leaves too little room on smaller machines.",
  },
  "perf-ultimate-power": {
    desktopOnly: true,
    why: "Desktop plan — on a laptop use High performance instead, it drains the battery.",
  },
  "perf-disable-widget": { win11Only: true, why: "Windows 11 only." },
  "perf-hide-start-recommended": { win11Only: true, why: "Windows 11 22H2 or newer." },
  "perf-end-task-taskbar": { win11Only: true, why: "Windows 11 23H2 or newer." },
  "perf-classic-context-menu": { win11Only: true, why: "Windows 11 only." },
  "priv-disable-recall": { win11Only: true, why: "Windows 11 Copilot+ PCs only." },
};

/** Why this tweak is not the right fit for the detected PC, or null when it is fine. */
export function fitWarning(
  tweak: { id: string },
  hw: Pick<HardwareProfile, "laptop" | "windows10" | "ramGB">,
): string | null {
  const rule = FIT_RULES[tweak.id];
  if (!rule) return null;
  if (rule.minRamGB != null && hw.ramGB != null && hw.ramGB < rule.minRamGB)
    return `${rule.why} This PC reports ~${Math.round(hw.ramGB)} GB.`;
  if (rule.win11Only && hw.windows10) return rule.why;
  if (rule.desktopOnly && hw.laptop) return rule.why;
  return null;
}

export function fitsHardware(
  tweak: { id: string },
  hw: Pick<HardwareProfile, "laptop" | "windows10" | "ramGB">,
): boolean {
  return fitWarning(tweak, hw) === null;
}
