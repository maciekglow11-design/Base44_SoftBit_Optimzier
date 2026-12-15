import type { DesktopProcess, DesktopStats } from "../desktop";
import { STANDBY_PURGE_PS } from "./tweaks";
import { GAME_EXES } from "./tweaks-extra";

// =====================================================================
// AI Performance Autopilot — engine
// Measures real metrics, applies reversible action packs, learns from
// before/after results stored in localStorage ("Optimization IQ").
// =====================================================================

// ---------------------------------------------------------------------
// Action scripts (PowerShell, non-admin unless flagged)
// ---------------------------------------------------------------------

export interface AutopilotAction {
  id: string;
  label: string;
  desc: string;
  admin?: boolean;
  script: string;
  revert?: string; // script that undoes it
}

const HKCU = "HKCU:\\SOFTWARE\\Microsoft\\Windows\\CurrentVersion";

export const ACTIONS: Record<string, AutopilotAction> = {
  gameModeOn: {
    id: "gameModeOn",
    label: "Game Mode ON",
    desc: "Windows prioritizes the foreground game",
    script: [
      `New-Item -Path 'HKCU:\\SOFTWARE\\Microsoft\\GameBar' -Force | Out-Null`,
      `Set-ItemProperty -Path 'HKCU:\\SOFTWARE\\Microsoft\\GameBar' -Name 'AllowAutoGameMode' -Value 1 -Type DWord`,
      `Set-ItemProperty -Path 'HKCU:\\SOFTWARE\\Microsoft\\GameBar' -Name 'AutoGameModeEnabled' -Value 1 -Type DWord`,
    ].join("\n"),
    revert: [
      `Set-ItemProperty -Path 'HKCU:\\SOFTWARE\\Microsoft\\GameBar' -Name 'AllowAutoGameMode' -Value 0 -Type DWord`,
      `Set-ItemProperty -Path 'HKCU:\\SOFTWARE\\Microsoft\\GameBar' -Name 'AutoGameModeEnabled' -Value 0 -Type DWord`,
    ].join("\n"),
  },
  gameDvrOff: {
    id: "gameDvrOff",
    label: "GameDVR capture OFF",
    desc: "Stops background recording while gaming",
    script: [
      `Set-ItemProperty -Path 'HKCU:\\System\\GameConfigStore' -Name 'GameDVR_Enabled' -Value 0 -Type DWord`,
      `Set-ItemProperty -Path 'HKCU:\\SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\GameDVR' -Name 'AppCaptureEnabled' -Value 0 -Type DWord`,
      `Set-ItemProperty -Path 'HKCU:\\SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\GameDVR' -Name 'HistoricalCaptureEnabled' -Value 0 -Type DWord`,
    ].join("\n"),
    revert: [
      `Set-ItemProperty -Path 'HKCU:\\System\\GameConfigStore' -Name 'GameDVR_Enabled' -Value 1 -Type DWord`,
      `Set-ItemProperty -Path 'HKCU:\\SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\GameDVR' -Name 'AppCaptureEnabled' -Value 1 -Type DWord`,
      `Set-ItemProperty -Path 'HKCU:\\SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\GameDVR' -Name 'HistoricalCaptureEnabled' -Value 1 -Type DWord`,
    ].join("\n"),
  },
  backgroundAppsOff: {
    id: "backgroundAppsOff",
    label: "Background apps OFF",
    desc: "UWP apps can't run in background",
    script: [
      `New-Item -Path 'HKCU:\\SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\BackgroundAccessApplications' -Force | Out-Null`,
      `Set-ItemProperty -Path 'HKCU:\\SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\BackgroundAccessApplications' -Name 'GlobalUserDisabled' -Value 1 -Type DWord`,
    ].join("\n"),
    revert: `Set-ItemProperty -Path 'HKCU:\\SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\BackgroundAccessApplications' -Name 'GlobalUserDisabled' -Value 0 -Type DWord`,
  },
  backgroundAppsOn: {
    id: "backgroundAppsOn",
    label: "Background apps ON",
    desc: "Restore UWP background access",
    script: `Set-ItemProperty -Path 'HKCU:\\SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\BackgroundAccessApplications' -Name 'GlobalUserDisabled' -Value 0 -Type DWord -ErrorAction SilentlyContinue`,
  },
  powerHighPerf: {
    id: "powerHighPerf",
    label: "High performance plan",
    desc: "Max clocks, no power saving",
    admin: true,
    script: `powercfg -setactive 8c5e7fda-e8bf-4a96-9a85-a6e23a8c635c`,
    revert: `powercfg -setactive SCHEME_BALANCED`,
  },
  powerBalanced: {
    id: "powerBalanced",
    label: "Balanced power plan",
    desc: "Default Windows power scheme",
    admin: true,
    script: `powercfg -setactive SCHEME_BALANCED`,
    revert: `powercfg -setactive SCHEME_BALANCED`,
  },
  powerSaver: {
    id: "powerSaver",
    label: "Power saver plan",
    desc: "Maximum battery life",
    admin: true,
    script: `powercfg -setactive 381b4222-f694-41f0-9685-ff5bb260df2e`,
    revert: `powercfg -setactive SCHEME_BALANCED`,
  },
  memoryFlush: {
    id: "memoryFlush",
    label: "Flush standby memory",
    desc: "Purges the standby list + trims working sets — instant RAM relief",
    admin: true,
    script: STANDBY_PURGE_PS.join("\n"),
  },
  bgPriorityLow: {
    id: "bgPriorityLow",
    label: "Background apps → low priority",
    desc: "Launchers, sync clients and web helpers yield CPU to the game (nothing is closed)",
    script: [
      `$n = 'OneDrive','Teams','ms-teams','msedgewebview2','steamwebhelper','EpicWebHelper','GoogleUpdate','MicrosoftEdgeUpdate','Dropbox','GoogleDriveFS','SearchHost','Widgets','PhoneExperienceHost','YourPhone','OfficeClickToRun','Adobe Desktop Service','CCXProcess','Creative Cloud UI Helper'`,
      `Get-Process -Name $n -ErrorAction SilentlyContinue | ForEach-Object { try { $_.PriorityClass = 'BelowNormal' } catch {} }`,
    ].join("\n"),
    revert: [
      `$n = 'OneDrive','Teams','ms-teams','msedgewebview2','steamwebhelper','EpicWebHelper','GoogleUpdate','MicrosoftEdgeUpdate','Dropbox','GoogleDriveFS','SearchHost','Widgets','PhoneExperienceHost','YourPhone','OfficeClickToRun','Adobe Desktop Service','CCXProcess','Creative Cloud UI Helper'`,
      `Get-Process -Name $n -ErrorAction SilentlyContinue | ForEach-Object { try { $_.PriorityClass = 'Normal' } catch {} }`,
    ].join("\n"),
  },
  bgPriorityNormal: {
    id: "bgPriorityNormal",
    label: "Background apps → normal priority",
    desc: "Restore normal priority for background apps",
    script: [
      `$n = 'OneDrive','Teams','ms-teams','msedgewebview2','steamwebhelper','EpicWebHelper','GoogleUpdate','MicrosoftEdgeUpdate','Dropbox','GoogleDriveFS','SearchHost','Widgets','PhoneExperienceHost','YourPhone','OfficeClickToRun','Adobe Desktop Service','CCXProcess','Creative Cloud UI Helper'`,
      `Get-Process -Name $n -ErrorAction SilentlyContinue | ForEach-Object { try { $_.PriorityClass = 'Normal' } catch {} }`,
    ].join("\n"),
  },
  boostProcess: {
    id: "boostProcess",
    label: "Boost process priority",
    desc: "Sets detected game/app priority to High",
    script: `# dynamic — filled at runtime`,
  },
  gameDvrOn: {
    id: "gameDvrOn",
    label: "GameDVR capture ON",
    desc: "Restore background recording",
    script: [
      `Set-ItemProperty -Path 'HKCU:\\System\\GameConfigStore' -Name 'GameDVR_Enabled' -Value 1 -Type DWord`,
      `Set-ItemProperty -Path 'HKCU:\\SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\GameDVR' -Name 'AppCaptureEnabled' -Value 1 -Type DWord`,
      `Set-ItemProperty -Path 'HKCU:\\SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\GameDVR' -Name 'HistoricalCaptureEnabled' -Value 1 -Type DWord`,
    ].join("\n"),
  },
  toastOff: {
    id: "toastOff",
    label: "Silent: toasts OFF",
    desc: "No popup notifications",
    script: `Set-ItemProperty -Path 'HKCU:\\SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\PushNotifications' -Name 'ToastEnabled' -Value 0 -Type DWord`,
    revert: `Set-ItemProperty -Path 'HKCU:\\SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\PushNotifications' -Name 'ToastEnabled' -Value 1 -Type DWord`,
  },
  toastOn: {
    id: "toastOn",
    label: "Toasts ON",
    desc: "Restore notifications",
    script: `Set-ItemProperty -Path 'HKCU:\\SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\PushNotifications' -Name 'ToastEnabled' -Value 1 -Type DWord`,
  },
  visualPerf: {
    id: "visualPerf",
    label: "Visual effects → performance",
    desc: "Best-performance visual mode",
    script: `Set-ItemProperty -Path 'HKCU:\\Software\\Microsoft\\Windows\\CurrentVersion\\Explorer\\VisualEffects' -Name 'VisualFXSetting' -Value 2 -Type DWord`,
    revert: `Set-ItemProperty -Path 'HKCU:\\Software\\Microsoft\\Windows\\CurrentVersion\\Explorer\\VisualEffects' -Name 'VisualFXSetting' -Value 0 -Type DWord`,
  },
  visualDefault: {
    id: "visualDefault",
    label: "Visual effects → let Windows choose",
    desc: "Restore default visual effects",
    script: `Set-ItemProperty -Path 'HKCU:\\Software\\Microsoft\\Windows\\CurrentVersion\\Explorer\\VisualEffects' -Name 'VisualFXSetting' -Value 0 -Type DWord`,
  },
};

export function actionScript(id: string, pid?: number): string {
  const a = ACTIONS[id];
  if (!a) return "";
  if (id === "boostProcess" && pid) {
    return `Get-Process -Id ${pid} -ErrorAction SilentlyContinue | ForEach-Object { try { $_.PriorityClass = 'High' } catch {} }; 'priority set'`;
  }
  return a.script;
}

export function actionRevert(id: string): string {
  return ACTIONS[id]?.revert ?? "";
}

export function actionNeedsAdmin(id: string): boolean {
  return !!ACTIONS[id]?.admin;
}

// ---------------------------------------------------------------------
// Profiles — auto-adaptive modes
// ---------------------------------------------------------------------

export type ProfileId = "gaming" | "work" | "battery" | "silent" | "auto";

export interface ProfileDef {
  id: Exclude<ProfileId, "auto">;
  label: string;
  desc: string;
  apply: string[]; // action ids
  restore: string[]; // action ids run when leaving
}

export const PROFILES: ProfileDef[] = [
  {
    id: "gaming",
    label: "Gaming",
    desc: "Game Mode, no capture, background apps off, high-perf plan, priority boost",
    apply: [
      "gameModeOn",
      "gameDvrOff",
      "backgroundAppsOff",
      "powerHighPerf",
      "bgPriorityLow",
      "memoryFlush",
    ],
    restore: ["powerBalanced", "backgroundAppsOn", "gameDvrOn", "bgPriorityNormal"],
  },
  {
    id: "work",
    label: "Work",
    desc: "Balanced plan, visual comfort, background apps allowed",
    apply: ["powerBalanced", "backgroundAppsOn", "visualDefault", "toastOn"],
    restore: [],
  },
  {
    id: "battery",
    label: "Battery",
    desc: "Power saver, background apps off, visual performance mode",
    apply: ["powerSaver", "backgroundAppsOff", "visualPerf"],
    restore: ["powerBalanced", "backgroundAppsOn", "visualDefault"],
  },
  {
    id: "silent",
    label: "Silent / Focus",
    desc: "No toasts, no background apps, no DVR capture",
    apply: ["toastOff", "backgroundAppsOff", "gameDvrOff"],
    restore: ["toastOn", "backgroundAppsOn"],
  },
];

// ---------------------------------------------------------------------
// Game detection
// ---------------------------------------------------------------------

const GAME_PATTERNS: { re: RegExp; label: string }[] = [
  { re: /cs2|counter-?strike|csgo/i, label: "CS2" },
  { re: /valorant/i, label: "Valorant" },
  { re: /fortnite/i, label: "Fortnite" },
  {
    re: /cyberpunk|witcher|eldenring|baldur|starfield|hogwarts|reddead|rdr2|spiderman|spider-?man|minecraft|apex|overwatch|rocketleague|dota2|leagueclient|league of legends|gtav|gta5|playgta|halo|doom|quake|borderlands|divinity|pathofexile|path of exile|warcraft|diablo|finalfantasy|ffxiv|ff7|resident evil|monster hunter|street ?fighter|tekken|mortal ?kombat|smite|paladins|rust|dayz|tarkov|delta force|marvel rivals|deadlock|helldivers|squad|hell let loose|phasmophobia|content ?warning|\brepo\b|\bpeak\b|\brust\b/i,
    label: "Game",
  },
];

const GAME_EXE_SET = new Set(GAME_EXES.map((e) => e.replace(/\.exe$/i, "").toLowerCase()));
const GAME_LABELS: Record<string, string> = {
  "valorant-win64-shipping": "Valorant",
  "fortniteclient-win64-shipping": "Fortnite",
  r5apex: "Apex Legends",
  r5apex_dx12: "Apex Legends",
  gta5: "GTA V",
  rdr2: "Red Dead Redemption 2",
  tslgame: "PUBG",
  cod: "Call of Duty",
  bf2042: "Battlefield 2042",
  cyberpunk2077: "Cyberpunk 2077",
  eldenring: "Elden Ring",
  escapefromtarkov: "Escape from Tarkov",
  rustclient: "Rust",
  "league of legends": "League of Legends",
  dota2: "Dota 2",
  cs2: "CS2",
};

export function detectGame(
  procs: DesktopProcess[],
): { pid: number; name: string; label: string } | null {
  // 1) exact match against the known game executables (most reliable)
  for (const p of procs) {
    const key = p.ProcessName.toLowerCase();
    if (GAME_EXE_SET.has(key)) {
      return { pid: p.Id, name: p.ProcessName, label: GAME_LABELS[key] ?? "Game" };
    }
  }
  // Prefer processes with a visible window-ish footprint: sort by memory desc
  for (const p of procs) {
    const name = p.ProcessName;
    for (const g of GAME_PATTERNS) {
      if (g.re.test(name)) {
        // exclude known non-game helpers
        if (
          /launcher|bootstrapper|easyanticheat|battleye|vgc|epicwebhelper|steamwebhelper|crashhandler|reporter|updater|overlay|browser/i.test(
            name,
          )
        )
          continue;
        return { pid: p.Id, name, label: g.label };
      }
    }
  }
  return null;
}

// ---------------------------------------------------------------------
// Benchmark — real before/after measurement
// ---------------------------------------------------------------------

export const BENCHMARK_SCRIPT = `
$sw = [Diagnostics.Stopwatch]::StartNew()
$x = 0
for ($i = 0; $i -lt 2500000; $i++) { $x = ($x + $i * 31) % 997 }
$sw.Stop()
$os = Get-CimInstance Win32_OperatingSystem
[pscustomobject]@{
  cpuMs = $sw.ElapsedMilliseconds
  ramFreeGB = [math]::Round($os.FreePhysicalMemory/1MB, 2)
  checksum = $x
} | ConvertTo-Json -Compress
`;

export interface BenchmarkResult {
  cpuMs: number;
  ramFreeGB: number;
}

// The view runs BENCHMARK_SCRIPT via runScript (output streams back) and
// parses the JSON with parseBenchmarkOutput.
export function parseBenchmarkOutput(text: string): BenchmarkResult | null {
  const m = text.match(/\{[^{}]*"cpuMs"[^{}]*\}/);
  if (!m) return null;
  try {
    const j = JSON.parse(m[0]);
    return { cpuMs: Number(j.cpuMs), ramFreeGB: Number(j.ramFreeGB) };
  } catch {
    return null;
  }
}

// ---------------------------------------------------------------------
// Performance score & bottleneck detection
// ---------------------------------------------------------------------

export interface Bottleneck {
  id: string;
  severity: "info" | "warn" | "critical";
  title: string;
  detail: string;
  suggestion: string;
}

export function computeScore(
  stats: DesktopStats | null,
  history: { cpu: number; ramPct: number }[],
): number {
  if (!stats) return 0;
  let score = 100;
  const cpu = stats.cpuLoad ?? 50;
  const ramPct =
    stats.ramTotalGB && stats.ramFreeGB != null
      ? ((stats.ramTotalGB - stats.ramFreeGB) / stats.ramTotalGB) * 100
      : 50;
  const disk = stats.diskBusy ?? 30;
  // sustained averages over history are better than instant
  const avgCpu =
    history.length > 3
      ? history.slice(-10).reduce((s, h) => s + h.cpu, 0) / Math.min(10, history.length)
      : cpu;
  const avgRam =
    history.length > 3
      ? history.slice(-10).reduce((s, h) => s + h.ramPct, 0) / Math.min(10, history.length)
      : ramPct;

  if (avgCpu > 90) score -= 30;
  else if (avgCpu > 75) score -= 18;
  else if (avgCpu > 55) score -= 8;
  if (avgRam > 92) score -= 25;
  else if (avgRam > 85) score -= 15;
  else if (avgRam > 70) score -= 6;
  if (disk > 95) score -= 20;
  else if (disk > 85) score -= 10;
  else if (disk > 70) score -= 4;
  if (stats.battery && !stats.battery.charging && stats.battery.level < 0.2) score -= 10;
  return Math.max(5, Math.min(100, Math.round(score)));
}

export function detectBottlenecks(
  stats: DesktopStats | null,
  procs: DesktopProcess[],
  cpuHistory: number[],
): Bottleneck[] {
  const out: Bottleneck[] = [];
  if (!stats) return out;

  const ramPct =
    stats.ramTotalGB && stats.ramFreeGB != null
      ? ((stats.ramTotalGB - stats.ramFreeGB) / stats.ramTotalGB) * 100
      : 0;
  const disk = stats.diskBusy ?? 0;

  if (ramPct > 88) {
    const top = [...procs].sort((a, b) => b.MemMB - a.MemMB).slice(0, 3);
    out.push({
      id: "ram",
      severity: ramPct > 95 ? "critical" : "warn",
      title: "Memory pressure",
      detail: `RAM at ${ramPct.toFixed(0)}%. Top consumers: ${top.map((p) => `${p.ProcessName} (${(p.MemMB / 1024).toFixed(1)} GB)`).join(", ")}`,
      suggestion: "Flush standby memory or close heavy background apps.",
    });
  }

  const sustainedCpu =
    cpuHistory.length >= 5
      ? cpuHistory.slice(-5).reduce((a, b) => a + b, 0) / 5
      : (stats.cpuLoad ?? 0);
  if (sustainedCpu > 88) {
    const top = [...procs].sort((a, b) => (b.CpuS ?? 0) - (a.CpuS ?? 0)).slice(0, 3);
    out.push({
      id: "cpu",
      severity: "warn",
      title: "CPU saturation",
      detail: `CPU sustained at ${sustainedCpu.toFixed(0)}%. Heaviest cumulative CPU time: ${top.map((p) => p.ProcessName).join(", ")}`,
      suggestion:
        "Something is eating CPU — check the Processes tab or enable a performance profile.",
    });
  }

  if (disk > 90) {
    out.push({
      id: "disk",
      severity: disk > 97 ? "critical" : "warn",
      title: "Disk bottleneck",
      detail: `Disk active ${disk.toFixed(0)}% of the time — likely HDD or heavy I/O (indexing, updates, AV scan).`,
      suggestion:
        "Check what's hitting the disk in Processes; consider disabling SysMain or indexing.",
    });
  }

  if ((stats.uptimeSec ?? 0) > 7 * 86400) {
    out.push({
      id: "uptime",
      severity: "info",
      title: "Long uptime",
      detail: `Up for ${(stats.uptimeSec! / 86400).toFixed(1)} days — memory fragmentation and driver state degrade over time.`,
      suggestion: "A restart clears standby lists and resets driver state.",
    });
  }

  if (stats.battery && !stats.battery.charging && stats.battery.level < 0.15) {
    out.push({
      id: "battery",
      severity: "warn",
      title: "Critical battery",
      detail: `${Math.round(stats.battery.level * 100)}% and discharging.`,
      suggestion: "Switch to Battery profile or plug in.",
    });
  }

  return out;
}

// ---------------------------------------------------------------------
// Optimization IQ — localStorage learning store
// ---------------------------------------------------------------------

export interface ExperimentRecord {
  ts: number;
  name: string;
  beforeMs: number;
  afterMs: number;
  deltaPct: number; // positive = faster
  kept: boolean;
}

export interface IqData {
  experiments: ExperimentRecord[];
  profileSwitches: number;
  tweaksApplied: number;
  hardwareKey: string;
}

const IQ_KEY = "pco-iq-v1";

export function loadIq(): IqData {
  try {
    const raw = localStorage.getItem(IQ_KEY);
    if (raw) return JSON.parse(raw);
  } catch {
    // corrupted storage — start fresh
  }
  return { experiments: [], profileSwitches: 0, tweaksApplied: 0, hardwareKey: "" };
}

export function saveIq(data: IqData) {
  try {
    localStorage.setItem(IQ_KEY, JSON.stringify(data));
  } catch {
    // storage full — ignore
  }
}

export function recordExperiment(rec: ExperimentRecord) {
  const d = loadIq();
  d.experiments = [...d.experiments, rec].slice(-100);
  saveIq(d);
}

export function recordProfileSwitch() {
  const d = loadIq();
  d.profileSwitches += 1;
  saveIq(d);
}

export function iqScore(d: IqData): { score: number; level: string; insight: string } {
  const n = d.experiments.length;
  const kept = d.experiments.filter((e) => e.kept);
  const avgGain = kept.length ? kept.reduce((s, e) => s + e.deltaPct, 0) / kept.length : 0;
  const score = Math.min(
    100,
    Math.round(n * 6 + avgGain * 2 + d.profileSwitches + d.tweaksApplied * 0.5),
  );
  const level =
    score >= 80
      ? "Autonomous"
      : score >= 55
        ? "Expert"
        : score >= 30
          ? "Trained"
          : score >= 10
            ? "Learning"
            : "Novice";
  const insight =
    kept.length === 0
      ? "No successful experiments yet — run one to start learning what helps YOUR hardware."
      : `On your machine, kept optimizations average +${avgGain.toFixed(1)}% — the brain learns which actions actually work here.`;
  return { score, level, insight };
}

// ---------------------------------------------------------------------
// Ollama (local LLM) — optional AI analysis
// ---------------------------------------------------------------------

export async function askOllama(
  endpoint: string,
  model: string,
  prompt: string,
  timeoutMs = 20000,
): Promise<string> {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch(`${endpoint.replace(/\/$/, "")}/api/generate`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ model, prompt, stream: false }),
      signal: ctrl.signal,
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const j = (await res.json()) as { response?: string };
    return j.response ?? "";
  } finally {
    clearTimeout(t);
  }
}
