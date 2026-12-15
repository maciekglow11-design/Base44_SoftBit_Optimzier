import { useEffect, useMemo, useState } from "react";
import {
  CheckCircle2,
  Cpu,
  Download,
  ExternalLink,
  Gamepad2,
  Info,
  MonitorPlay,
  TriangleAlert,
  Wand2,
  XCircle,
} from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { getDesktop, type DesktopStats } from "@/lib/desktop";
import { useDesktopStats } from "@/lib/optimizer/desktop-hooks";
import { CodeBlock, EmptyState, Panel } from "./bits";

type GpuVendor = "nvidia" | "amd" | "intel" | "unknown";

function detectVendor(stats: DesktopStats | null, webglRenderer: string | null): GpuVendor {
  const name = `${stats?.gpuName ?? ""} ${webglRenderer ?? ""}`.toLowerCase();
  if (/nvidia|geforce|rtx|gtx|quadro/.test(name)) return "nvidia";
  if (/amd|radeon|rx \d|ryzen/.test(name)) return "amd";
  if (/intel|arc|iris|uhd|xe/.test(name)) return "intel";
  return "unknown";
}

interface FgOption {
  name: string;
  vendor: GpuVendor[] | "all";
  kind: "app" | "driver" | "guide";
  desc: string;
  pros: string;
  cons: string;
  wingetId?: string;
  url?: string;
  steps?: string[];
}

const FG_OPTIONS: FgOption[] = [
  {
    name: "Lossless Scaling (LSFG 3)",
    vendor: "all",
    kind: "app",
    desc: "The app with the yellow duck — open-source frame generation that works on ANY GPU. Scales your game up and generates intermediate frames via LS1/LSFG models.",
    pros: "Free, works on NVIDIA/AMD/Intel, per-game profiles, huge FPS gains",
    cons: "Slight input latency added (mitigated by frame limit + reflex), anti-cheat incompatible in some online games",
    wingetId: "LizardByte.LosslessScaling",
    url: "https://store.steampowered.com/app/993090/Lossless_Scaling/",
    steps: [
      "Install via winget (button below) or Steam",
      "Launch the game, open Lossless Scaling",
      "Pick the game window → set Scaling mode 'Lossless' or 'LS1', enable Frame Generation",
      "Cap in-game FPS to ~half your refresh rate for best results",
      "Enable Reflex/Anti-Lag in-game if available",
    ],
  },
  {
    name: "NVIDIA Smooth Motion / driver FG",
    vendor: ["nvidia"],
    kind: "driver",
    desc: "Native frame generation built into NVIDIA drivers. 'Smooth Motion' (RTX 50) and driver-level FG (RTX 40/30 supported titles) generate frames inside the driver — zero added latency overhead vs LSFG.",
    pros: "Native, lowest latency, works with Reflex",
    cons: "RTX-only, only in supported games (list grows per driver)",
    url: "https://www.nvidia.com/en-us/drivers/",
    steps: [
      "Update to the latest NVIDIA Game Ready driver",
      "In-game: enable Frame Generation where supported (usually FG Quality/Balanced/Performance)",
      "Or NVIDIA App → Graphics → per-game 'Frame Generation' toggle",
      "For RTX 50: enable 'Smooth Motion' in NVIDIA App for global FG",
    ],
  },
  {
    name: "AMD Fluid Motion Frames (AFMF 2)",
    vendor: ["amd"],
    kind: "driver",
    desc: "AMD's driver-level frame generation — works in ANY game on RX 6000/7000/9000 GPUs via Adrenalin software. Generates up to 2x/3x/4x frames automatically.",
    pros: "Works in every game, driver-level, no third-party app",
    cons: "RX 6000 series and newer only; can add artifacts in fast motion",
    url: "https://www.amd.com/en/support",
    steps: [
      "Update AMD Software: Adrenalin Edition to latest",
      "Gaming → Graphics → enable 'AMD Fluid Motion Frames' (AFMF)",
      "Set FPS target — AFMF multiplies your base FPS",
      "Per-game profiles supported",
    ],
  },
  {
    name: "Intel XeSS Frame Generation",
    vendor: ["intel"],
    kind: "driver",
    desc: "Intel Arc GPUs support XeSS-FG in supported games — native driver-level generation similar to DLSS-FG.",
    pros: "Native on Arc, good quality",
    cons: "Arc-only, limited game support (growing)",
    url: "https://www.intel.com/content/www/us/en/download-center/home.html",
    steps: [
      "Update Intel Arc & Iris Xe Graphics driver",
      "In supported games enable XeSS Frame Generation",
    ],
  },
  {
    name: "OptiScaler (advanced)",
    vendor: "all",
    kind: "app",
    desc: "Injects FSR3/AFMF frame generation into games that don't support it natively. Popular with AMD users on unsupported titles.",
    pros: "Unlocks FG in hundreds of extra games",
    cons: "Anti-cheat risk — do NOT use in online games; can be flagged",
    wingetId: "OptiScaler.OptiScaler",
    url: "https://github.com/cdozdil/OptiScaler",
    steps: [
      "Install OptiScaler (winget below)",
      "Run it once — it injects FSR3-FG hooks into DX11/DX12 games",
      "Enable 'Frame Generation' globally or per-game",
      "NEVER use in games with anti-cheat (Valorant, Fortnite, etc.)",
    ],
  },
];

const READINESS_SCRIPT = `
$gpu = Get-CimInstance Win32_VideoController | Where-Object { $_.Name -notmatch 'Remote|Basic' } | Select-Object -First 1
$hags = (Get-ItemProperty 'HKLM:\\SYSTEM\\CurrentControlSet\\Control\\GraphicsDrivers' -Name HwSchMode -ErrorAction SilentlyContinue).HwSchMode
Write-Output "GPU: $($gpu.Name)"
Write-Output "VRAM: $([math]::Round($gpu.AdapterRAM/1GB,1)) GB"
Write-Output "Driver: $($gpu.DriverVersion) ($($gpu.DriverDate))"
Write-Output "HAGS: $(if ($hags -eq 2) {'Enabled'} elseif ($hags -eq 1) {'Disabled'} else {'Default'})"
$nvidia = Get-Process -Name 'NVDisplay.Container*','nvcontainer' -ErrorAction SilentlyContinue
Write-Output "NVIDIA services running: $([bool]$nvidia)"
$ls = Get-ItemProperty 'HKLM:\\SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\*','HKLM:\\SOFTWARE\\WOW6432Node\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\*' -ErrorAction SilentlyContinue | Where-Object { $_.DisplayName -match 'Lossless|OptiScaler' } | Select-Object -First 1 DisplayName
Write-Output "FG tools installed: $(if ($ls) { $ls.DisplayName } else { 'none detected' })"
`;

export function FrameGenView() {
  const api = getDesktop();
  const { stats } = useDesktopStats(5000);
  const [webglRenderer, setWebglRenderer] = useState<string | null>(null);
  const [installing, setInstalling] = useState<string | null>(null);
  const [installLog, setInstallLog] = useState("");
  const [checkOutput, setCheckOutput] = useState("");
  const [checking, setChecking] = useState(false);

  useEffect(() => {
    // reuse the same WebGL trick as dashboard
    try {
      const c = document.createElement("canvas");
      const gl = c.getContext("webgl") as WebGLRenderingContext | null;
      const dbg = gl?.getExtension("WEBGL_debug_renderer_info");
      if (gl && dbg) setWebglRenderer(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) as string);
    } catch {
      // WebGL unavailable — vendor detection falls back to desktop stats
    }
  }, []);

  const vendor = useMemo(() => detectVendor(stats, webglRenderer), [stats, webglRenderer]);

  useEffect(() => {
    if (!api) return;
    return api.onRunOutput((chunk) => {
      setInstallLog((o) => (o + chunk).slice(-8000));
      setCheckOutput((o) => (o + chunk).slice(-8000));
    });
  }, [api]);

  const runCheck = async () => {
    if (!api) return;
    setChecking(true);
    setCheckOutput("");
    await api.runScript({ script: READINESS_SCRIPT, admin: false });
    setChecking(false);
  };

  const install = async (opt: FgOption) => {
    if (!api || !opt.wingetId) return;
    setInstalling(opt.wingetId);
    setInstallLog("");
    await api.wingetInstall(opt.wingetId);
    setInstalling(null);
  };

  const relevant = FG_OPTIONS.filter((o) => o.vendor === "all" || o.vendor.includes(vendor));
  const gpuLabel = stats?.gpuName ?? webglRenderer ?? "Unknown GPU";

  return (
    <div className="grid gap-5">
      <Panel
        title="Frame Generation"
        subtitle="AI/upscaling frame-gen tools — the real tech behind 'FPS multiplier' apps"
        icon={<MonitorPlay className="h-4 w-4" />}
      >
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center">
          <div className="flex items-center gap-3 rounded-xl border border-border bg-muted/30 p-4">
            <div className="flex h-11 w-11 items-center justify-center rounded-lg bg-primary/15 text-primary">
              <Cpu className="h-6 w-6" />
            </div>
            <div className="min-w-0">
              <div className="truncate text-sm font-semibold" title={gpuLabel}>
                {gpuLabel}
              </div>
              <div className="mt-0.5 flex items-center gap-2 text-xs text-muted-foreground">
                <Badge variant="secondary" className="font-normal uppercase">
                  {vendor === "unknown" ? "unknown GPU" : vendor}
                </Badge>
                {stats?.gpuVramGB != null && <span>{stats.gpuVramGB} GB VRAM</span>}
                {stats?.gpuDriver && <span className="truncate">driver {stats.gpuDriver}</span>}
              </div>
            </div>
          </div>
          <div className="flex-1">
            <p className="text-sm text-muted-foreground">
              {vendor === "nvidia" &&
                "NVIDIA detected — you have access to native driver FG, Smooth Motion (RTX 50), plus LSFG for everything else."}
              {vendor === "amd" &&
                "AMD detected — AFMF 2 in Adrenalin works in ANY game, plus Lossless Scaling for finer control."}
              {vendor === "intel" &&
                "Intel Arc detected — XeSS-FG in supported titles, Lossless Scaling as universal fallback."}
              {vendor === "unknown" &&
                "Couldn't identify your GPU vendor — Lossless Scaling works on anything."}
            </p>
            <div className="mt-2 flex flex-wrap gap-2">
              {api && (
                <Button
                  variant="outline"
                  size="sm"
                  className="h-8 gap-1.5 text-xs"
                  onClick={runCheck}
                  disabled={checking}
                >
                  <Wand2 className="h-3.5 w-3.5" />
                  {checking ? "Checking…" : "Run FG readiness check"}
                </Button>
              )}
              <Button
                variant="ghost"
                size="sm"
                className="h-8 gap-1.5 text-xs"
                onClick={() => api?.openExternal("https://github.com/Txryo/lsfg-vk")}
              >
                <ExternalLink className="h-3.5 w-3.5" /> Vulkan LSFG fork
              </Button>
            </div>
          </div>
        </div>
      </Panel>

      <div className="grid gap-4 lg:grid-cols-2">
        {relevant.map((opt) => (
          <div
            key={opt.name}
            className="flex flex-col rounded-xl border border-border bg-card/50 p-5"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="text-sm font-semibold">{opt.name}</h3>
                <div className="mt-1 flex flex-wrap gap-1.5">
                  <Badge variant="secondary" className="font-normal">
                    {opt.kind}
                  </Badge>
                  {opt.vendor !== "all" && (
                    <Badge variant="outline" className="font-normal uppercase">
                      {opt.vendor.join("/")}
                    </Badge>
                  )}
                </div>
              </div>
              {opt.wingetId && api && (
                <Button
                  size="sm"
                  className="h-8 shrink-0 gap-1.5 text-xs"
                  onClick={() => install(opt)}
                  disabled={installing !== null}
                >
                  <Download className="h-3.5 w-3.5" />
                  {installing === opt.wingetId ? "Installing…" : "Install"}
                </Button>
              )}
            </div>
            <p className="mt-3 text-xs leading-relaxed text-muted-foreground">{opt.desc}</p>
            <div className="mt-3 grid gap-2 text-[11px]">
              <p className="flex gap-1.5 text-emerald-400">
                <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                <span>{opt.pros}</span>
              </p>
              <p className="flex gap-1.5 text-amber-400">
                <TriangleAlert className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                <span>{opt.cons}</span>
              </p>
            </div>
            {opt.steps && (
              <ol className="mt-3 space-y-1 border-t border-border/60 pt-3 text-[11px] text-muted-foreground">
                {opt.steps.map((s, i) => (
                  <li key={i} className="flex gap-2">
                    <span className="font-mono text-primary">{i + 1}.</span>
                    <span>{s}</span>
                  </li>
                ))}
              </ol>
            )}
            {opt.url && api && (
              <button
                onClick={() => {
                  if (opt.url) void api.openExternal(opt.url);
                }}
                className="mt-3 inline-flex items-center gap-1 text-[11px] font-medium text-primary hover:underline"
              >
                <ExternalLink className="h-3 w-3" /> Open page
              </button>
            )}
          </div>
        ))}
      </div>

      {!api && (
        <Panel title="Console" subtitle="Requires desktop app">
          <EmptyState
            icon={<Gamepad2 className="h-8 w-8" />}
            title="Run inside the desktop app"
            hint="GPU detection, winget installs and readiness checks need Electron. Run `npm run desktop`."
          />
        </Panel>
      )}

      {api && (checkOutput || installLog) && (
        <Panel title="Output" subtitle="Live log from winget / PowerShell">
          <CodeBlock
            code={
              (installLog ? "=== winget install ===\n" + installLog : "") +
              (checkOutput ? "\n=== readiness check ===\n" + checkOutput : "")
            }
            maxHeight="max-h-72"
          />
        </Panel>
      )}

      <Panel
        title="Honest warnings"
        subtitle="Read before installing"
        icon={<Info className="h-4 w-4" />}
      >
        <ul className="space-y-2 text-xs text-muted-foreground">
          <li className="flex gap-2">
            <XCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-rose-400" />
            Frame generation <span className="text-foreground">cannot create detail</span> — it
            interpolates frames, so fast motion can show artifacts. Native driver FG (NVIDIA/AMD)
            looks best.
          </li>
          <li className="flex gap-2">
            <XCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-rose-400" />
            <span className="text-foreground">Anti-cheat:</span> never use LSFG/OptiScaler in online
            games with kernel anti-cheat (Valorant, Fortnite, CoD, Apex). It can get you banned.
          </li>
          <li className="flex gap-2">
            <XCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-rose-400" />
            Frame gen adds latency — always cap base FPS below refresh/2 and enable Reflex/Anti-Lag.
          </li>
          <li className="flex gap-2">
            <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-400" />
            For single-player games, LSFG is the easiest 2–4x FPS multiplier available — it's the
            same engine that made the yellow-duck app famous.
          </li>
        </ul>
      </Panel>
    </div>
  );
}
