import type { Tweak } from "./tweaks";

// =====================================================================
// Vendor tweaks (v1.4.0) — only meaningful on one GPU family.
// Each entry is locked with `vendor`, so the UI hides it when a
// different card is detected (see tweak-match.ts).
// Same rules as the rest of the catalog: literal registry writes only,
// so Safety Center can verify the state and the snapshot can undo it.
// =====================================================================

const R = String.raw;
const reg = (path: string, name: string, value: string | number, type = "DWord") =>
  `Set-ItemProperty -Path '${path}' -Name '${name}' -Value ${value} -Type ${type}`;

const NV_FTS = R`HKLM:\SOFTWARE\NVIDIA Corporation\Global\FTS`;
const NV_DRIVER = R`HKLM:\SYSTEM\CurrentControlSet\Services\nvlddmkm\Parameters`;
const AMD_PRIMARY = R`HKLM:\SYSTEM\CurrentControlSet\Control\Class\{4d36e968-e325-11ce-bfc1-08002be10318}\0000`;

export const VENDOR_TWEAKS: Tweak[] = [
  // ------------------------------------------------------------------
  // NVIDIA
  // ------------------------------------------------------------------
  {
    id: "gpu-nv-fts-telemetry-off",
    title: "NVIDIA: turn off driver telemetry (registry)",
    description:
      "The NVIDIA driver keeps a feature-telemetry block that reports driver events in the background. These three switches are the registry side of it — the service and scheduled-task side is covered by 'Disable NVIDIA / AMD telemetry & updaters'.",
    category: "privacy",
    risk: "safe",
    admin: true,
    reboot: false,
    vendor: "nvidia",
    tags: ["nvidia", "gpu", "telemetry", "background"],
    ps1: [
      `New-Item -Path '${NV_FTS}' -Force | Out-Null`,
      reg(NV_FTS, "EnableRID44231", 0),
      reg(NV_FTS, "EnableRID64640", 0),
      reg(NV_FTS, "EnableRID66610", 0),
    ],
    revert: [
      reg(NV_FTS, "EnableRID44231", 1),
      reg(NV_FTS, "EnableRID64640", 1),
      reg(NV_FTS, "EnableRID66610", 1),
    ],
    note: "A driver update can write these values back. Re-run the tweak after a GPU driver install.",
  },
  {
    id: "gpu-nv-disable-dynamic-pstate",
    title: "NVIDIA: stop the GPU dropping to a low power state",
    description:
      "The driver may down-clock between frames and take a moment to ramp back up, which shows up as small hitches in lighter games and in the desktop. This pins the performance state so clocks stay up while the session runs.",
    category: "gaming",
    risk: "moderate",
    admin: true,
    reboot: true,
    vendor: "nvidia",
    tags: ["nvidia", "gpu", "stutter", "clocks"],
    ps1: [
      `New-Item -Path '${NV_DRIVER}' -Force | Out-Null`,
      reg(NV_DRIVER, "DisableDynamicPstate", 1),
    ],
    revert: [reg(NV_DRIVER, "DisableDynamicPstate", 0)],
    note: "Higher idle power draw and a warmer card. Keep it off on a laptop running on battery.",
  },

  // ------------------------------------------------------------------
  // AMD
  // ------------------------------------------------------------------
  {
    id: "gpu-amd-ulps-off",
    title: "AMD: disable ULPS (ultra low power state)",
    description:
      "ULPS parks the Radeon GPU in a deep idle state. On some systems waking it back up causes micro-stutter, black flashes or a second monitor that takes a moment to come back. Disabling it keeps the card in its normal idle state instead.",
    category: "gaming",
    risk: "moderate",
    admin: true,
    reboot: true,
    vendor: "amd",
    tags: ["amd", "radeon", "gpu", "stutter"],
    ps1: [reg(AMD_PRIMARY, "EnableUlps", 0)],
    revert: [reg(AMD_PRIMARY, "EnableUlps", 1)],
    note: "Applies to the primary adapter entry (0000). Costs a few watts at idle; on a laptop, revert it on battery.",
  },
  {
    id: "gpu-amd-vari-bright-off",
    title: "AMD: turn off Vari-Bright screen dimming",
    description:
      "Vari-Bright dims and washes out the laptop panel to save power, and it also keeps a display post-processing stage running. Turning it off gives the panel its real colours back and removes that work.",
    category: "performance",
    risk: "safe",
    admin: true,
    reboot: true,
    vendor: "amd",
    tags: ["amd", "radeon", "display", "laptop"],
    ps1: [reg(AMD_PRIMARY, "PP_VariBrightFeatureEnable", 0)],
    revert: [reg(AMD_PRIMARY, "PP_VariBrightFeatureEnable", 1)],
    note: "Laptops only — a desktop Radeon has nothing to dim and simply ignores it.",
  },
];
