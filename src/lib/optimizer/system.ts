import { useEffect, useState } from "react";

export interface BatteryInfo {
  supported: boolean;
  charging: boolean;
  level: number; // 0..1
}

export interface ConnectionInfo {
  effectiveType: string;
  downlink: number; // Mbps
  rtt: number; // ms
  saveData: boolean;
}

export interface MemorySample {
  used: number; // bytes
  total: number; // bytes
  ts: number;
}

export interface SystemInfo {
  os: string;
  browser: string;
  browserVersion: string;
  cpuCores: number;
  deviceMemoryGB: number | null;
  screen: { width: number; height: number; dpr: number };
  language: string;
  timezone: string;
  online: boolean;
  battery: BatteryInfo;
  connection: ConnectionInfo | null;
  memory: { used: number; total: number; limit: number } | null;
  storage: { used: number; total: number } | null;
  hardwareConcurrency: number;
  maxTouchPoints: number;
  isWindows: boolean;
  isMobile: boolean;
  gpuRenderer: string | null;
}

function detectOS(ua: string): { os: string; isWindows: boolean } {
  if (/Windows NT 10\.0/.test(ua)) return { os: "Windows 10/11", isWindows: true };
  if (/Windows NT 6\.3/.test(ua)) return { os: "Windows 8.1", isWindows: true };
  if (/Windows NT 6\.1/.test(ua)) return { os: "Windows 7", isWindows: true };
  if (/Windows NT 6\.0/.test(ua)) return { os: "Windows Vista", isWindows: true };
  if (/Android/.test(ua)) return { os: "Android", isWindows: false };
  if (/iPhone|iPad/.test(ua)) return { os: "iOS", isWindows: false };
  if (/Mac OS X/.test(ua)) return { os: "macOS", isWindows: false };
  if (/CrOS/.test(ua)) return { os: "ChromeOS", isWindows: false };
  if (/Linux/.test(ua)) return { os: "Linux", isWindows: false };
  return { os: "Unknown", isWindows: false };
}

function detectBrowser(ua: string): { browser: string; version: string } {
  const edge = ua.match(/Edg\/(\d+)/);
  if (edge) return { browser: "Edge", version: edge[1] ?? "" };
  const opera = ua.match(/OPR\/(\d+)/);
  if (opera) return { browser: "Opera", version: opera[1] ?? "" };
  const chrome = ua.match(/Chrome\/(\d+)/);
  if (chrome && !/Edg/.test(ua)) return { browser: "Chrome", version: chrome[1] ?? "" };
  const firefox = ua.match(/Firefox\/(\d+)/);
  if (firefox) return { browser: "Firefox", version: firefox[1] ?? "" };
  const safari = ua.match(/Version\/(\d+).*Safari/);
  if (safari) return { browser: "Safari", version: safari[1] ?? "" };
  return { browser: "Unknown", version: "" };
}

async function getGpuRenderer(): Promise<string | null> {
  try {
    const canvas = document.createElement("canvas");
    const gl =
      (canvas.getContext("webgl") as WebGLRenderingContext | null) ??
      (canvas.getContext("experimental-webgl") as WebGLRenderingContext | null);
    if (!gl) return null;
    const dbg = gl.getExtension("WEBGL_debug_renderer_info");
    if (!dbg) return null;
    return gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) as string | null;
  } catch {
    return null;
  }
}

export function useSystemInfo(): { info: SystemInfo | null; memoryHistory: MemorySample[] } {
  const [info, setInfo] = useState<SystemInfo | null>(null);
  const [memoryHistory, setMemoryHistory] = useState<MemorySample[]>([]);

  useEffect(() => {
    const ua = navigator.userAgent;
    const { os, isWindows } = detectOS(ua);
    const { browser, version } = detectBrowser(ua);

    const nav = navigator as Navigator & {
      deviceMemory?: number;
      connection?: {
        effectiveType?: string;
        downlink?: number;
        rtt?: number;
        saveData?: boolean;
      };
      getBattery?: () => Promise<{
        charging: boolean;
        level: number;
        addEventListener: (t: string, cb: () => void) => void;
      }>;
      storage?: { estimate: () => Promise<{ usage?: number; quota?: number }> };
      gpu?: unknown;
    };

    const perf = performance as Performance & {
      memory?: { usedJSHeapSize: number; totalJSHeapSize: number; jsHeapSizeLimit: number };
    };

    const base: SystemInfo = {
      os,
      browser,
      browserVersion: version,
      cpuCores: navigator.hardwareConcurrency || 0,
      deviceMemoryGB: nav.deviceMemory ?? null,
      screen: {
        width: window.screen.width,
        height: window.screen.height,
        dpr: window.devicePixelRatio || 1,
      },
      language: navigator.language,
      timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
      online: navigator.onLine,
      battery: { supported: false, charging: true, level: 1 },
      connection: null,
      memory: perf.memory
        ? {
            used: perf.memory.usedJSHeapSize,
            total: perf.memory.totalJSHeapSize,
            limit: perf.memory.jsHeapSizeLimit,
          }
        : null,
      storage: null,
      hardwareConcurrency: navigator.hardwareConcurrency || 0,
      maxTouchPoints: navigator.maxTouchPoints || 0,
      isWindows,
      isMobile: /Android|iPhone|iPad|Mobile/.test(ua),
      gpuRenderer: null,
    };

    if (nav.connection) {
      base.connection = {
        effectiveType: nav.connection.effectiveType ?? "4g",
        downlink: nav.connection.downlink ?? 0,
        rtt: nav.connection.rtt ?? 0,
        saveData: nav.connection.saveData ?? false,
      };
    }

    setInfo(base);

    // Battery (async, Chromium only)
    nav
      .getBattery?.()
      .then((b) => {
        setInfo((prev) =>
          prev
            ? {
                ...prev,
                battery: { supported: true, charging: b.charging, level: b.level },
              }
            : prev,
        );
      })
      .catch(() => {});

    // Storage estimate (async)
    nav.storage
      ?.estimate()
      .then((est) => {
        if (est.usage != null && est.quota != null) {
          const used = est.usage,
            total = est.quota;
          setInfo((prev) => (prev ? { ...prev, storage: { used, total } } : prev));
        }
      })
      .catch(() => {});

    // GPU renderer (async)
    getGpuRenderer().then((renderer) => {
      if (renderer) setInfo((prev) => (prev ? { ...prev, gpuRenderer: renderer } : prev));
    });

    // Live memory history sampler (Chromium only, ~2 min window)
    const interval = setInterval(() => {
      const m = perf.memory;
      if (!m) return;
      const sample: MemorySample = {
        used: m.usedJSHeapSize,
        total: m.totalJSHeapSize,
        ts: Date.now(),
      };
      setMemoryHistory((h) => [...h.slice(-119), sample]);
      setInfo((prev) =>
        prev
          ? {
              ...prev,
              memory: {
                used: m.usedJSHeapSize,
                total: m.totalJSHeapSize,
                limit: m.jsHeapSizeLimit,
              },
            }
          : prev,
      );
    }, 1000);

    const onOnline = () => setInfo((p) => (p ? { ...p, online: true } : p));
    const onOffline = () => setInfo((p) => (p ? { ...p, online: false } : p));
    window.addEventListener("online", onOnline);
    window.addEventListener("offline", onOffline);

    return () => {
      clearInterval(interval);
      window.removeEventListener("online", onOnline);
      window.removeEventListener("offline", onOffline);
    };
  }, []);

  return { info, memoryHistory };
}

// ---------------------------------------------------------------------
// Formatting helpers
// ---------------------------------------------------------------------

export function formatBytes(bytes: number): string {
  if (!bytes || bytes <= 0) return "0 B";
  const units = ["B", "KB", "MB", "GB", "TB"];
  const i = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1);
  const v = bytes / Math.pow(1024, i);
  return `${v >= 100 ? Math.round(v) : v.toFixed(1)} ${units[i]}`;
}

export function formatMB(mb: number): string {
  return formatBytes(mb * 1024 * 1024);
}

export function formatUptime(): string {
  const sec = Math.floor(performance.now() / 1000);
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  if (h > 0) return `${h}h ${m}m`;
  return `${m}m ${sec % 60}s`;
}
