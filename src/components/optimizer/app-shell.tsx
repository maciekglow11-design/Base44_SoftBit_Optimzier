import { useCallback, useEffect, useState } from "react";
import {
  Activity,
  Brain,
  BrushCleaning,
  Gauge,
  LayoutDashboard,
  ListChecks,
  MonitorPlay,
  Minus,
  Rocket,
  Server,
  SlidersHorizontal,
  Square,
  TerminalSquare,
  Wifi,
  X,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import { cn } from "@/lib/utils";
import logoAsset from "@/assets/softbit-logo.png.asset.json";
import { SafetyCenter } from "./safety-center";
import { useTweakScan } from "@/hooks/use-tweak-scan";
import { useJournal } from "@/hooks/use-journal";
import { getDesktop } from "@/lib/desktop";
import { Dashboard } from "./dashboard";
import { TweaksView } from "./tweaks-view";
import { ScriptsView } from "./scripts-view";
import { CleanupView } from "./cleanup-view";
import { JournalView } from "./journal-view";
import { ProcessesView } from "./processes-view";
import { StartupView } from "./startup-view";
import { FrameGenView } from "./framegen-view";
import { AutopilotView } from "./autopilot-view";
import { NetworkView } from "./network-view";
import { LicenseCard } from "@/components/license/license-card";
import { LicenseGate } from "@/components/license/license-gate";
import { useLicense } from "@/lib/license/context";

type ViewId =
  | "safety"
  | "dashboard"
  | "autopilot"
  | "tweaks"
  | "scripts"
  | "cleanup"
  | "processes"
  | "startup"
  | "network"
  | "framegen"
  | "journal";

const NAV: { id: ViewId; label: string; icon: React.ReactNode; hint: string }[] = [
  {
    id: "safety",
    label: "Safety Center",
    icon: <ListChecks className="h-4 w-4" />,
    hint: "System scan, measurements & recovery",
  },
  {
    id: "dashboard",
    label: "Dashboard",
    icon: <LayoutDashboard className="h-4 w-4" />,
    hint: "Live system telemetry",
  },
  {
    id: "autopilot",
    label: "Autopilot",
    icon: <Brain className="h-4 w-4" />,
    hint: "AI performance brain",
  },
  {
    id: "tweaks",
    label: "Tweaks",
    icon: <SlidersHorizontal className="h-4 w-4" />,
    hint: "184 optimizations",
  },
  {
    id: "scripts",
    label: "Script Builder",
    icon: <TerminalSquare className="h-4 w-4" />,
    hint: "Generate & run .ps1",
  },
  {
    id: "cleanup",
    label: "Cleanup",
    icon: <BrushCleaning className="h-4 w-4" />,
    hint: "Maintenance tools",
  },
  {
    id: "processes",
    label: "Processes",
    icon: <Activity className="h-4 w-4" />,
    hint: "Real process manager",
  },
  {
    id: "startup",
    label: "Startup & Services",
    icon: <Server className="h-4 w-4" />,
    hint: "Boot & services control",
  },
  {
    id: "network",
    label: "Network Lab",
    icon: <Wifi className="h-4 w-4" />,
    hint: "Ping, jitter & DNS benchmark",
  },
  {
    id: "framegen",
    label: "Frame Gen",
    icon: <MonitorPlay className="h-4 w-4" />,
    hint: "AI frame generation",
  },
  {
    id: "journal",
    label: "Journal",
    icon: <ListChecks className="h-4 w-4" />,
    hint: "Applied history",
  },
];

export function OptimizerApp() {
  const license = useLicense();
  // A packaged build with a license server configured refuses to start without a
  // valid lease; the web preview and `--dev` desktop runs always open.
  if (license.required && !license.hasAccess) return <LicenseGate />;
  return <OptimizerShell />;
}

function OptimizerShell() {
  const [view, setView] = useState<ViewId>("dashboard");
  const [licenseOpen, setLicenseOpen] = useState(false);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const scan = useTweakScan();
  const { entries, add: addJournal, clear: clearJournal } = useJournal();

  const toggle = useCallback((id: string) => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }, []);

  const setSelectedIds = useCallback((ids: string[]) => setSelected(new Set(ids)), []);
  const clearSelection = useCallback(() => setSelected(new Set()), []);

  // Activity is not proof of current Windows configuration.
  const appliedIds = new Set(
    scan.results.filter((row) => row.state === "applied").map((row) => row.id),
  );
  const appliedCount = appliedIds.size;

  return (
    <div className="dark optimizer-root flex h-screen overflow-hidden bg-background text-foreground">
      {/* Sidebar */}
      <aside className="flex w-56 shrink-0 optimizer-sidebar flex-col border-r border-border bg-sidebar">
        <div className="flex items-center gap-2.5 border-b border-sidebar-border px-4 py-4">
          <img
            src={logoAsset.url}
            alt="SoftBit"
            className="h-9 w-auto max-w-[120px] object-contain"
          />
          <div className="flex flex-col">
            <span className="text-sm font-bold tracking-tight text-foreground">SoftBit</span>
            <span className="text-[10px] font-semibold uppercase tracking-[0.18em] text-primary">
              optimizer
            </span>
          </div>
        </div>
        <ScrollArea className="flex-1">
          <nav className="space-y-1 p-3">
            {NAV.map((item) => {
              const active = view === item.id;
              const badge =
                item.id === "tweaks" || item.id === "scripts"
                  ? selected.size
                  : item.id === "journal"
                    ? appliedCount
                    : 0;
              return (
                <Button
                  variant="ghost"
                  key={item.id}
                  aria-label={item.label}
                  title={item.label}
                  onClick={() => setView(item.id)}
                  className={cn(
                    "relative flex w-full items-center gap-3 rounded-lg px-3 py-2 text-left text-sm transition-colors",
                    active
                      ? "bg-sidebar-accent text-sidebar-accent-foreground"
                      : "text-sidebar-foreground/70 hover:bg-sidebar-accent/60 hover:text-sidebar-foreground",
                  )}
                >
                  {active && (
                    <span className="absolute left-0 top-1/2 h-5 w-1 -translate-y-1/2 rounded-r-full bg-sidebar-primary" />
                  )}
                  <span className={cn(active && "text-sidebar-primary")}>{item.icon}</span>
                  <span className="flex-1 font-medium">{item.label}</span>
                  {badge > 0 && (
                    <span className="rounded-full bg-primary px-1.5 py-0.5 text-[10px] font-bold text-primary-foreground">
                      {badge}
                    </span>
                  )}
                </Button>
              );
            })}
          </nav>
        </ScrollArea>
        <div className="space-y-3 border-t border-sidebar-border p-3">
          <LicenseCard onOpen={() => setLicenseOpen(true)} />
          <div className="px-1">
            <div className="text-xs font-semibold text-warning">Closed beta · v1.2.0</div>
            <Button
              variant="ghost"
              size="sm"
              className="mt-1 w-full justify-start px-0 text-xs text-muted-foreground"
              onClick={() => setView("safety")}
            >
              Safety & release status
            </Button>
          </div>
        </div>
      </aside>

      {/* Main */}
      <div className="flex min-w-0 flex-1 flex-col">
        <TitleBar />
        <header className="flex h-14 shrink-0 items-center justify-between border-b border-border bg-card/40 px-5 backdrop-blur">
          <div>
            <h1 className="text-sm font-semibold capitalize">
              {view === "scripts" ? "Script Builder" : view}
            </h1>
            <p className="text-[11px] text-muted-foreground">
              {NAV.find((n) => n.id === view)?.hint}
            </p>
          </div>
          <div className="flex items-center gap-2">
            {selected.size > 0 && (
              <>
                <span className="rounded-full bg-primary/15 px-2.5 py-1 text-xs font-medium text-primary">
                  {selected.size} selected
                </span>
                <Button
                  variant="outline"
                  size="sm"
                  className="h-8 text-xs"
                  onClick={clearSelection}
                >
                  Clear
                </Button>
                <Button size="sm" className="h-8 text-xs" onClick={() => setView("scripts")}>
                  Build script
                </Button>
              </>
            )}
          </div>
        </header>
        <ScrollArea className="flex-1">
          <main className="mx-auto max-w-6xl p-5">
            {view === "safety" && <SafetyCenter scan={scan} />}
            {view === "dashboard" && <Dashboard onNavigate={(v) => setView(v as ViewId)} />}
            {/* Autopilot stays mounted (hidden) so it keeps learning/profiling
                while the user browses other tabs — e.g. during a game. */}
            <div className={view === "autopilot" ? undefined : "hidden"}>
              <AutopilotView active={view === "autopilot"} />
            </div>
            {view === "tweaks" && (
              <TweaksView
                selected={selected}
                onToggle={toggle}
                onSetSelected={setSelectedIds}
                onClearSelection={clearSelection}
                onNavigate={(v) => setView(v as ViewId)}
                addJournal={addJournal}
                appliedIds={appliedIds}
              />
            )}
            {view === "scripts" && (
              <ScriptsView
                selected={selected}
                onToggle={toggle}
                onClearSelection={clearSelection}
                onNavigate={(v) => setView(v as ViewId)}
                addJournal={addJournal}
              />
            )}
            {view === "cleanup" && <CleanupView />}
            {view === "processes" && <ProcessesView />}
            {view === "startup" && <StartupView />}
            {view === "network" && <NetworkView />}
            {view === "framegen" && <FrameGenView />}
            {view === "journal" && <JournalView entries={entries} onClear={clearJournal} />}
          </main>
        </ScrollArea>
      </div>
      {licenseOpen && <LicenseGate onClose={() => setLicenseOpen(false)} />}
    </div>
  );
}

// Frameless window titlebar — only rendered inside Electron.
function TitleBar() {
  const api = getDesktop();
  const [maximized, setMaximized] = useState(false);

  useEffect(() => {
    if (!api?.winIsMaximized || !api?.onMaximized) return;
    api.winIsMaximized().then((r) => setMaximized(!!r.maximized));
    const off = api.onMaximized(setMaximized);
    return off;
  }, [api]);

  if (!api?.winControl) return null;

  const btn =
    "app-no-drag flex h-full w-11 items-center justify-center text-muted-foreground transition-colors hover:bg-accent hover:text-foreground";

  return (
    <div className="app-drag flex h-9 shrink-0 select-none items-center border-b border-border/60 bg-card/30">
      <div className="flex items-center gap-2 px-4">
        <img src={logoAsset.url} alt="SoftBit" className="h-5 w-auto max-w-[60px] object-contain" />
        <span className="text-[11px] font-semibold tracking-wide text-muted-foreground">
          SoftBit optimizer
        </span>
      </div>
      <div className="app-no-drag ml-auto flex h-full items-stretch">
        <button
          className={btn}
          onClick={() => api.winControl?.("minimize")}
          title="Minimize"
          aria-label="Minimize"
        >
          <Minus className="h-3.5 w-3.5" />
        </button>
        <button
          className={btn}
          onClick={() => api.winControl?.("toggle-maximize")}
          title={maximized ? "Restore" : "Maximize"}
          aria-label={maximized ? "Restore" : "Maximize"}
        >
          {maximized ? <Square className="h-3 w-3" /> : <Square className="h-3 w-3" />}
        </button>
        <button
          className="app-no-drag flex h-full w-11 items-center justify-center text-muted-foreground transition-colors hover:bg-destructive hover:text-foreground"
          onClick={() => api.winControl?.("close")}
          title="Close"
          aria-label="Close"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  );
}
