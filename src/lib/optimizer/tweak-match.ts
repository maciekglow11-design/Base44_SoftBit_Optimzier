import type { GpuVendor, Tweak } from "./tweaks";

// =====================================================================
// Hardware matching — keeps GPU-specific tweaks away from the wrong card.
// Detection is best effort: an unknown vendor must never hide tweaks.
// =====================================================================

export const VENDOR_LABEL: Record<GpuVendor, string> = {
  nvidia: "NVIDIA",
  amd: "AMD",
  intel: "Intel",
};

export interface HardwareProfile {
  vendor: GpuVendor | null;
  gpuName: string | null;
  laptop: boolean;
  windows11: boolean;
  /** Only true when the OS string positively says Windows 10 (browsers report "10/11"). */
  windows10: boolean;
  ramGB: number | null;
  cores: number;
}

export interface HardwareInput {
  gpuRenderer?: string | null;
  gpuName?: string | null;
  hasBattery?: boolean;
  os?: string | null;
  ramGB?: number | null;
  cores?: number | null;
}

const VENDOR_PATTERNS: { vendor: GpuVendor; re: RegExp }[] = [
  { vendor: "nvidia", re: /nvidia|geforce|quadro|\brtx\s?\d|\bgtx\s?\d|\bnvs\s?\d/i },
  { vendor: "amd", re: /\bamd\b|radeon|firepro|\bati\b|\brx\s?\d{3,4}\b/i },
  { vendor: "intel", re: /\bintel\b|\biris\b|\buhd graphics\b|\barc\s?[a-z]?\d/i },
];

export function detectGpuVendor(name: string | null | undefined): GpuVendor | null {
  if (!name) return null;
  for (const p of VENDOR_PATTERNS) if (p.re.test(name)) return p.vendor;
  return null;
}

export function buildHardwareProfile(input: HardwareInput): HardwareProfile {
  const os = input.os ?? "";
  const windows11 = /Windows 11/i.test(os);
  return {
    vendor: detectGpuVendor(input.gpuName) ?? detectGpuVendor(input.gpuRenderer),
    gpuName: input.gpuName ?? input.gpuRenderer ?? null,
    laptop: !!input.hasBattery,
    windows11,
    // Browsers report "Windows 10/11", which is not proof of either version.
    windows10: !windows11 && /Windows 10\b/i.test(os) && !/10\/11/.test(os),
    ramGB: input.ramGB ?? null,
    cores: input.cores ?? 0,
  };
}

/**
 * Vendor-locked tweaks only fit the matching card. With an unknown vendor
 * everything stays visible — hiding a working tweak is worse than showing it.
 */
export function tweakFits(tweak: Pick<Tweak, "vendor">, hw: HardwareProfile): boolean {
  return !tweak.vendor || !hw.vendor || tweak.vendor === hw.vendor;
}
