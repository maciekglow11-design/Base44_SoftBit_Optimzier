import type { ScanSpec, ScanResult } from "./optimizer/tweak-state";
import type { FrameMetrics } from "./optimizer/presentmon";

// Typed bridge to the Electron backend (window.pcOptimizer).
// Returns null in a plain browser — UI falls back to browser detection.

export interface DesktopDisk {
  DeviceID: string;
  Size: number; // GB
  Free: number; // GB
}

export interface DesktopStats {
  cpuName?: string;
  cpuCores?: number;
  cpuThreads?: number;
  cpuLoad?: number;
  ramTotalGB?: number;
  ramFreeGB?: number;
  osCaption?: string;
  osVersion?: string;
  osBuild?: string;
  gpuName?: string | null;
  gpuDriver?: string | null;
  gpuVramGB?: number | null;
  disks?: DesktopDisk[];
  battery?: { charging: boolean; level: number } | null;
  network?: { name: string; desc: string; speed: string } | null;
  diskBusy?: number | null; // % disk time, 0-100
  uptimeSec?: number;
  hostname?: string;
  error?: string;
}

export interface DesktopProcess {
  Id: number;
  ProcessName: string;
  MemMB: number;
  CpuS: number | null;
  Path?: string | null;
  Company?: string | null;
}

export interface StartupItem {
  name: string;
  command: string;
  location: string;
  kind: "registry" | "file" | "wmi";
  regPath?: string;
  regHive?: string;
  filePath?: string;
  user?: string;
  disabled?: boolean;
}

export interface ServiceItem {
  Name: string;
  DisplayName: string;
  Status: string;
  StartType: string;
  CanStop?: boolean;
}

export interface RunResult {
  ok: boolean;
  code?: number;
  elevated?: boolean;
  timeout?: boolean;
  error?: string;
  errors?: number;
}

export interface GameProfile {
  exe: string;
  profile: "gaming" | "work" | "silent";
  enabled: boolean;
}
export interface ProfileStatus {
  rows: GameProfile[];
  active: GameProfile | null;
  error: string | null;
}
export interface CaptureResult {
  ok?: boolean;
  cancelled?: boolean;
  error?: string;
  metrics?: FrameMetrics;
}
export interface RecoveryStatus {
  packages?: { Name: string; PackageFullName: string; InstallLocation?: string }[];
  files?: { original: string; backup: string }[];
  error?: string;
}
export interface UpdateStatus {
  state: string;
  message: string;
}

export interface DesktopDevice {
  id: string;
  name: string;
  platform: string;
}

/** License lease storage lives in Electron (DPAPI-encrypted in userData). */
export interface DesktopLicenseApi {
  device: () => Promise<DesktopDevice>;
  read: () => Promise<unknown>;
  write: (license: unknown) => Promise<{ ok: boolean; error?: string }>;
  clear: () => Promise<{ ok: boolean }>;
}

export interface PcOptimizerApi {
  isElectron: true;
  scanTweaks: (specs: ScanSpec[]) => Promise<ScanResult[] | { error: string }>;
  onTweaksChanged: (cb: () => void) => () => void;
  gameProfiles: () => Promise<ProfileStatus>;
  saveGameProfiles: (rows: GameProfile[]) => Promise<ProfileStatus & { ok: boolean }>;
  importPresentMon: () => Promise<CaptureResult>;
  capturePresentMon: (payload: { pid: number; seconds: number }) => Promise<CaptureResult>;
  listRecovery: () => Promise<RecoveryStatus>;
  restoreFiles: () => Promise<RunResult>;
  openStore: (name: string) => Promise<{ ok: boolean }>;
  openDiagnostics: () => Promise<string>;
  updateStatus: () => Promise<UpdateStatus>;
  checkUpdates: () => Promise<UpdateStatus>;
  downloadUpdate: () => Promise<UpdateStatus>;
  installUpdate: () => Promise<UpdateStatus>;
  getStats: () => Promise<DesktopStats>;
  listProcesses: () => Promise<DesktopProcess[] | { error: string }>;
  killProcess: (pid: number) => Promise<{ ok: boolean; error?: string }>;
  listStartup: () => Promise<StartupItem[] | { error: string }>;
  disableStartup: (item: StartupItem) => Promise<{ ok: boolean; error?: string }>;
  enableStartup: (item: StartupItem) => Promise<{ ok: boolean; error?: string }>;
  listServices: () => Promise<ServiceItem[] | { error: string }>;
  runScript: (payload: { script: string; admin: boolean }) => Promise<RunResult>;
  onRunOutput: (cb: (chunk: string) => void) => () => void;
  wingetInstall: (id: string) => Promise<{ ok: boolean; code?: number; timeout?: boolean }>;
  openExternal: (url: string) => Promise<{ ok: boolean }>;
  winControl?: (action: "minimize" | "toggle-maximize" | "close") => Promise<{
    ok: boolean;
    maximized?: boolean;
  }>;
  winIsMaximized?: () => Promise<{ maximized: boolean }>;
  onMaximized?: (cb: (v: boolean) => void) => () => void;
  license?: DesktopLicenseApi;
  appInfo: () => Promise<{
    isElectron: boolean;
    isPackaged?: boolean;
    version: string;
    platform: string;
    arch: string;
    node: string;
  }>;
}

declare global {
  interface Window {
    pcOptimizer?: PcOptimizerApi;
  }
}

let consented = false;
let wrappedApi: PcOptimizerApi | null = null;
export function getDesktop(): PcOptimizerApi | null {
  if (typeof window === "undefined") return null;
  const api = window.pcOptimizer;
  if (!api) return null;
  if (wrappedApi) return wrappedApi;
  wrappedApi = {
    ...api,
    runScript: async (payload) => {
      if (!consented) {
        consented = window.confirm(
          "SoftBit Optimizer — closed beta. System changes are made at your own risk. Back up important files. A restore point may be unavailable; not every operation is reversible. Windows 10/11 and anti-cheat compatibility are not yet verified. Do you accept and continue?",
        );
        if (!consented) return { ok: false, error: "Risk acknowledgement declined" };
      }
      if (
        /hypervisorlaunchtype off|FeatureSettingsOverride|Image File Execution Options/i.test(
          payload.script,
        ) &&
        !window.confirm(
          "Security / anti-cheat warning: this changes CPU protections, virtualization or IFEO game priorities. Vanguard, FACEIT, EAC, Valorant and CS2 may be affected. Compatibility is unverified. Continue?",
        )
      )
        return { ok: false, error: "Advanced operation cancelled" };
      return api.runScript(payload);
    },
    restoreFiles: async () => {
      if (
        !window.confirm(
          "Restore quarantined files? Existing destination files will not be overwritten. Windows may request administrator access.",
        )
      )
        return { ok: false, error: "Cancelled" };
      return api.restoreFiles();
    },
  };
  return wrappedApi;
}

export function isDesktop(): boolean {
  return getDesktop() !== null;
}

export function formatUptimeSec(sec: number): string {
  const d = Math.floor(sec / 86400);
  const h = Math.floor((sec % 86400) / 3600);
  const m = Math.floor((sec % 3600) / 60);
  if (d > 0) return `${d}d ${h}h`;
  if (h > 0) return `${h}h ${m}m`;
  return `${m}m ${sec % 60}s`;
}
