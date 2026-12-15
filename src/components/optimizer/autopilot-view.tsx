import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Activity,
  AlertTriangle,
  BatteryCharging,
  Brain,
  CheckCircle2,
  ChevronDown,
  Cpu,
  Disc3,
  FlaskConical,
  Gamepad2,
  HardDrive,
  MemoryStick,
  Play,
  RefreshCw,
  Server,
  Sparkles,
  TrendingUp,
  Zap,
} from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { cn } from "@/lib/utils";
import { getDesktop, type DesktopProcess } from "@/lib/desktop";
import { useDesktopStats } from "@/lib/optimizer/desktop-hooks";
import {
  BENCHMARK_SCRIPT,
  PROFILES,
  actionNeedsAdmin,
  actionRevert,
  actionScript,
  askOllama,
  computeScore,
  detectBottlenecks,
  detectGame,
  iqScore,
  loadIq,
  parseBenchmarkOutput,
  recordExperiment,
  recordProfileSwitch,
  type Bottleneck,
  type IqData,
  type ProfileId,
} from "@/lib/optimizer/autopilot";
import { EmptyState, Panel } from "./bits";

// =====================================================================
// Small sparkline for metric %
// =====================================================================
function Spark({
  data,
  color = "var(--success)",
  h = 44,
}: {
  data: number[];
  color?: string;
  h?: number;
}) {
  const w = 200;
  if (data.length < 2)
    return (
      <div
        style={{ height: h }}
        className="flex items-center justify-center text-[10px] text-muted-foreground"
      >
        …
      </div>
    );
  const pts = data
    .map(
      (v, i) =>
        `${(i / (data.length - 1)) * w},${h - 3 - (Math.min(100, Math.max(0, v)) / 100) * (h - 6)}`,
    )
    .join(" ");
  return (
    <svg
      viewBox={`0 0 ${w} ${h}`}
      className="w-full"
      style={{ height: h }}
      preserveAspectRatio="none"
    >
      <polyline points={pts} fill="none" stroke={color} strokeWidth="1.5" />
    </svg>
  );
}

// =====================================================================
// Helpers
// =====================================================================

function ramPctOf(stats: { ramTotalGB?: number; ramFreeGB?: number } | null): number {
  if (!stats?.ramTotalGB || stats.ramFreeGB == null) return 0;
  return ((stats.ramTotalGB - stats.ramFreeGB) / stats.ramTotalGB) * 100;
}

// =====================================================================
// Main view
// =====================================================================

export function AutopilotView({ active = true }: { active?: boolean }) {
  const api = getDesktop();
  const [procs, setProcs] = useState<DesktopProcess[]>([]);
  const [enabled, setEnabled] = useState(false);
  const [profile, setProfile] = useState<ProfileId>("auto");
  const [activeProfile, setActiveProfile] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [console_, setConsole] = useState("");
  const [iq, setIq] = useState<IqData>({
    experiments: [],
    profileSwitches: 0,
    tweaksApplied: 0,
    hardwareKey: "",
  });
  const [ollamaUrl, setOllamaUrl] = useState("http://localhost:11434");
  const [ollamaModel, setOllamaModel] = useState("llama3.2");
  useEffect(() => {
    setIq(loadIq());
    try {
      setOllamaUrl(localStorage.getItem("pco-ollama-url") ?? "http://localhost:11434");
      setOllamaModel(localStorage.getItem("pco-ollama-model") ?? "llama3.2");
    } catch {
      // localStorage unavailable (private mode); keep defaults
    }
  }, []);
  const [aiAnswer, setAiAnswer] = useState("");
  const [aiBusy, setAiBusy] = useState(false);

  const cpuHist = useRef<number[]>([]);
  const ramHist = useRef<number[]>([]);
  const diskHist = useRef<number[]>([]);
  const procCpuPrev = useRef<Map<number, { cpu: number; t: number }>>(new Map());
  const [stutterEvents, setStutterEvents] = useState<{ ts: number; kind: string; msg: string }[]>(
    [],
  );
  const [stutterOn, setStutterOn] = useState(false);
  const lastProfileRef = useRef<string | null>(null);

  // Poll fast when the tab is visible or the engine is working;
  // otherwise trickle so the brain still learns in the background.
  const live = active || enabled || stutterOn;
  const { stats, history } = useDesktopStats(live ? 2000 : 30000);

  // ---- output capture for runScript ----
  const captureRef = useRef("");
  useEffect(() => {
    if (!api) return;
    return api.onRunOutput((chunk) => {
      captureRef.current += chunk;
      setConsole((c) => (c + chunk).slice(-12000));
    });
  }, [api]);

  const run = useCallback(
    async (script: string, admin = false) => {
      if (!api) return { ok: false as const };
      captureRef.current = "";
      const res = await api.runScript({ script, admin });
      return res;
    },
    [api],
  );

  // ---- process polling ----
  const loadProcs = useCallback(async () => {
    if (!api) return;
    const r = await api.listProcesses();
    if (Array.isArray(r)) setProcs(r);
  }, [api]);

  useEffect(() => {
    loadProcs();
    const t = setInterval(loadProcs, live ? 8000 : 60000);
    return () => clearInterval(t);
  }, [loadProcs, live]);

  // ---- metrics history ----
  useEffect(() => {
    if (!stats) return;
    cpuHist.current = [...cpuHist.current.slice(-119), stats.cpuLoad ?? 0];
    ramHist.current = [...ramHist.current.slice(-119), ramPctOf(stats)];
    diskHist.current = [...diskHist.current.slice(-119), stats.diskBusy ?? 0];
  }, [stats]);

  const ramPct = ramPctOf(stats);
  const score = useMemo(() => computeScore(stats, history), [stats, history]);
  const bottlenecks = useMemo(
    () => detectBottlenecks(stats, procs, cpuHist.current),
    [stats, procs],
  );

  // ---- profile apply/restore ----
  const applyActions = useCallback(
    async (ids: string[], opts?: { revert?: boolean }) => {
      if (!api) return;
      const normal: string[] = [];
      const admin: string[] = [];
      for (const id of ids) {
        const script = opts?.revert ? actionRevert(id) : actionScript(id);
        if (!script) continue;
        (actionNeedsAdmin(id) ? admin : normal).push(script);
      }
      if (normal.length) {
        const result = await run(normal.join("\n\n"), false);
        if (!result.ok) throw new Error("Profile operation failed");
      }
      if (admin.length) {
        const result = await run(admin.join("\n\n"), true);
        if (!result.ok) throw new Error("Elevated profile operation failed");
      }
    },
    [api, run],
  );

  const applyProfile = useCallback(
    async (pid: string, automatic = false) => {
      const def = PROFILES.find((p) => p.id === pid);
      if (!def || busy) return;
      setBusy(`profile:${pid}`);
      try {
        // restore previous non-auto profile first
        if (lastProfileRef.current && lastProfileRef.current !== pid) {
          const prev = PROFILES.find((p) => p.id === lastProfileRef.current);
          if (prev) await applyActions(prev.restore);
        }
        await applyActions(def.apply);
        lastProfileRef.current = pid;
        setActiveProfile(pid);
        if (!automatic) setProfile(pid as ProfileId);
        recordProfileSwitch();
        setIq(loadIq());
      } catch (error) {
        setConsole((c) => c + "\n" + String(error));
      } finally {
        setBusy(null);
      }
    },
    [applyActions, busy],
  );

  // ---- auto mode watcher ----
  const game = useMemo(() => detectGame(procs), [procs]);

  useEffect(() => {
    if (!enabled || profile !== "auto" || busy) return;
    const lowBatt = stats?.battery && !stats.battery.charging && stats.battery.level < 0.2;
    let target: string | null = null;
    if (game) target = "gaming";
    else if (lowBatt) target = "battery";
    if (target && target !== lastProfileRef.current) {
      void applyProfile(target, true);
    } else if (!target && lastProfileRef.current && lastProfileRef.current !== "manual") {
      // game closed / battery ok → restore
      const prev = PROFILES.find((p) => p.id === lastProfileRef.current);
      if (prev) {
        setBusy("restore");
        void applyActions(prev.restore)
          .then(() => {
            lastProfileRef.current = null;
            setActiveProfile(null);
          })
          .catch((error) => setConsole((c) => c + "\n" + String(error)))
          .finally(() => setBusy(null));
      }
    }
  }, [enabled, profile, game, stats?.battery, busy, applyProfile, applyActions]);

  // ---- stutter hunter ----
  useEffect(() => {
    if (!stutterOn || !api) return;
    const iv = setInterval(async () => {
      const s = await api.getStats();
      if (s.error) return;
      const cpu = s.cpuLoad ?? 0;
      const ram =
        s.ramTotalGB && s.ramFreeGB != null
          ? ((s.ramTotalGB - s.ramFreeGB) / s.ramTotalGB) * 100
          : 0;
      const disk = s.diskBusy ?? 0;
      const events: { kind: string; msg: string }[] = [];
      if (cpu > 88) events.push({ kind: "cpu", msg: `CPU spike ${cpu.toFixed(0)}%` });
      if (ram > 90) events.push({ kind: "ram", msg: `RAM pressure ${ram.toFixed(0)}%` });
      if (disk > 92) events.push({ kind: "disk", msg: `Disk saturation ${disk.toFixed(0)}%` });
      if (events.length) {
        setStutterEvents((ev) =>
          [...events.map((e) => ({ ts: Date.now(), ...e })), ...ev].slice(0, 60),
        );
      }
      // per-process CPU spike detection (delta of cumulative CPU seconds)
      const r = await api.listProcesses();
      if (Array.isArray(r)) {
        const now = Date.now();
        const spikes: string[] = [];
        for (const p of r.slice(0, 40)) {
          const prev = procCpuPrev.current.get(p.Id);
          if (prev && p.CpuS != null) {
            const dt = (now - prev.t) / 1000;
            const dcpu = ((p.CpuS - prev.cpu) / dt) * 100; // % of one core
            if (dcpu > 80 && p.ProcessName.toLowerCase() !== "system idle process") {
              spikes.push(`${p.ProcessName} ~${dcpu.toFixed(0)}% core`);
            }
          }
          if (p.CpuS != null) procCpuPrev.current.set(p.Id, { cpu: p.CpuS, t: now });
        }
        if (spikes.length) {
          setStutterEvents((ev) =>
            [
              {
                ts: Date.now(),
                kind: "proc",
                msg: `Process spike: ${spikes.slice(0, 3).join(", ")}`,
              },
              ...ev,
            ].slice(0, 60),
          );
        }
      }
    }, 1500);
    return () => clearInterval(iv);
  }, [stutterOn, api]);

  // ---- experiments ----
  const EXPERIMENTS = [
    {
      id: "gamingPack",
      name: "Gaming pack (HKCU only)",
      desc: "Game Mode + GameDVR off + background apps off — no admin needed",
      apply: ["gameModeOn", "gameDvrOff", "backgroundAppsOff"],
      revert: ["gameModeOn", "gameDvrOff", "backgroundAppsOff"], // revert via actionRevert
    },
    {
      id: "memoryFlush",
      name: "Standby memory flush",
      desc: "EmptyWorkingSet on all processes — instant RAM relief",
      apply: ["memoryFlush"],
      revert: [],
    },
    {
      id: "powerPlan",
      name: "High performance plan",
      desc: "Switch to High performance power scheme",
      apply: ["powerHighPerf"],
      revert: ["powerHighPerf"],
    },
    {
      id: "visualPerf",
      name: "Visual effects → performance",
      desc: "Disable animations/transparency",
      apply: ["visualPerf"],
      revert: ["visualPerf"],
    },
  ];

  const [experiment, setExperiment] = useState<{
    running: boolean;
    stage: string;
    report: {
      name: string;
      before: number;
      after: number;
      delta: number;
      kept: boolean;
      ramBefore?: number;
      ramAfter?: number;
    } | null;
  }>({ running: false, stage: "", report: null });

  const benchOnce = useCallback(async (): Promise<number | null> => {
    // run benchmark, capture its JSON from the stream
    const before = captureRef.current.length;
    await run(BENCHMARK_SCRIPT, false);
    const text = captureRef.current.slice(before);
    const parsed = parseBenchmarkOutput(text);
    return parsed?.cpuMs ?? null;
  }, [run]);

  const runExperiment = useCallback(
    async (exp: (typeof EXPERIMENTS)[number]) => {
      if (!api || experiment.running) return;
      setExperiment({ running: true, stage: "baseline…", report: null });
      try {
        // baseline: 2 runs, take min
        setExperiment({ running: true, stage: "baseline run 1/2…", report: null });
        const b1 = await benchOnce();
        setExperiment({ running: true, stage: "baseline run 2/2…", report: null });
        const b2 = await benchOnce();
        if (b1 == null || b2 == null) throw new Error("benchmark failed");
        const before = Math.min(b1, b2);
        const ramBefore = stats?.ramFreeGB ?? 0;

        // apply
        setExperiment({ running: true, stage: "applying changes…", report: null });
        await applyActions(exp.apply);
        await new Promise((r) => setTimeout(r, 2500));

        // measure
        setExperiment({ running: true, stage: "measuring…", report: null });
        const a1 = await benchOnce();
        const a2 = await benchOnce();
        if (a1 == null || a2 == null) throw new Error("benchmark failed");
        const after = Math.min(a1, a2);
        const delta = ((before - after) / before) * 100;
        const ramAfter = stats?.ramFreeGB ?? 0;

        const keep = delta >= 1.5;
        if (!keep) {
          setExperiment({ running: true, stage: "reverting…", report: null });
          for (const id of exp.revert) {
            const rev = actionRevert(id);
            if (rev) await run(rev, actionNeedsAdmin(id));
          }
        } else {
          // mark applied in journal via recordExperiment
        }
        recordExperiment({
          ts: Date.now(),
          name: exp.name,
          beforeMs: before,
          afterMs: after,
          deltaPct: delta,
          kept: keep,
        });
        setIq(loadIq());
        setExperiment({
          running: false,
          stage: "",
          report: { name: exp.name, before, after, delta, kept: keep, ramBefore, ramAfter },
        });
      } catch (e) {
        setExperiment({ running: false, stage: "", report: null });
        setConsole((c) => c + `\n[experiment error] ${String(e)}\n`);
      }
    },
    [api, experiment.running, benchOnce, applyActions, run, stats],
  );

  // ---- AI (Ollama) ----
  const askAi = async () => {
    if (!stats) return;
    setAiBusy(true);
    setAiAnswer("");
    const ram = ramPct;
    const prompt = `You are a Windows performance analyst. Current telemetry: CPU ${stats.cpuLoad ?? "?"}%, RAM ${ram.toFixed(0)}%, Disk ${stats.diskBusy ?? "?"}%, GPU: ${stats.gpuName ?? "unknown"}, ${stats.cpuName ?? "CPU"} ${stats.cpuCores}c/${stats.cpuThreads}t, RAM total ${stats.ramTotalGB}GB, uptime ${Math.floor((stats.uptimeSec ?? 0) / 3600)}h, OS ${stats.osCaption}. Bottlenecks detected: ${bottlenecks.map((b) => b.title).join("; ") || "none"}. Top RAM processes: ${[
      ...procs,
    ]
      .sort((a, b) => b.MemMB - a.MemMB)
      .slice(0, 5)
      .map((p) => `${p.ProcessName} ${p.MemMB}MB`)
      .join(", ")}. Give 3-5 concrete, safe recommendations in Polish, max 150 words, no fluff.`;
    try {
      const ans = await askOllama(ollamaUrl, ollamaModel, prompt);
      setAiAnswer(ans || "(empty response)");
    } catch (e) {
      setAiAnswer(
        `Local AI unreachable: ${String(e)}. Is Ollama running? (ollama serve) Model: ${ollamaModel}`,
      );
    } finally {
      setAiBusy(false);
    }
  };

  const saveOllama = () => {
    localStorage.setItem("pco-ollama-url", ollamaUrl);
    localStorage.setItem("pco-ollama-model", ollamaModel);
  };

  const iqData = iqScore(iq);

  if (!api) {
    return (
      <Panel
        title="AI Performance Autopilot"
        subtitle="Desktop app required"
        icon={<Brain className="h-4 w-4" />}
      >
        <EmptyState
          icon={<Brain className="h-8 w-8" />}
          title="Browser mode"
          hint="The autopilot needs real OS telemetry — run `npm run desktop` to open the app."
        />
      </Panel>
    );
  }

  return (
    <div className="grid gap-5">
      {/* ======= STATUS HERO ======= */}
      <Panel
        title="AI Performance Autopilot"
        subtitle="Self-learning optimizer — measures, applies, verifies, reverts"
        icon={<Brain className="h-4 w-4" />}
        action={
          <div className="flex items-center gap-2">
            <Badge
              variant={enabled ? "default" : "secondary"}
              className={cn("font-normal", enabled && "bg-success")}
            >
              {enabled ? "ACTIVE" : "OFF"}
            </Badge>
            <Button
              size="sm"
              className={cn(
                "h-8 gap-1.5 text-xs",
                enabled ? "bg-destructive hover:bg-destructive" : "bg-success hover:bg-success",
              )}
              onClick={() => {
                setEnabled(!enabled);
                if (enabled && lastProfileRef.current) {
                  const prev = PROFILES.find((p) => p.id === lastProfileRef.current);
                  if (prev) applyActions(prev.restore);
                  lastProfileRef.current = null;
                  setActiveProfile(null);
                }
              }}
            >
              <PowerIcon on={enabled} />
              {enabled ? "Disable" : "Enable"}
            </Button>
          </div>
        }
      >
        <div className="grid gap-4 lg:grid-cols-4">
          <div className="flex flex-col items-center justify-center rounded-xl border border-border bg-muted/20 p-4">
            <div
              className={cn(
                "text-4xl font-bold tabular-nums",
                score >= 75 ? "text-success" : score >= 50 ? "text-warning" : "text-destructive",
              )}
            >
              {score}
            </div>
            <div className="text-xs text-muted-foreground">/100 performance index</div>
            <Progress value={score} className="mt-2 h-1.5 w-full" />
          </div>
          <MetricCard
            icon={<Cpu className="h-4 w-4" />}
            label="CPU"
            value={`${stats?.cpuLoad ?? "—"}%`}
            hist={cpuHist.current}
            color="var(--success)"
          />
          <MetricCard
            icon={<MemoryStick className="h-4 w-4" />}
            label="RAM"
            value={`${ramPct.toFixed(0)}%`}
            hist={ramHist.current}
            color="var(--primary)"
          />
          <MetricCard
            icon={<Disc3 className="h-4 w-4" />}
            label="Disk"
            value={`${stats?.diskBusy ?? "—"}%`}
            hist={diskHist.current}
            color="var(--warning)"
          />
        </div>

        {/* Profile selector */}
        <div className="mt-5">
          <div className="mb-2 text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
            Performance profile{" "}
            {profile === "auto" && enabled && (
              <span className="text-primary">— auto (detected: {game ? game.label : "work"})</span>
            )}
          </div>
          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-5">
            <ProfileButton
              active={profile === "auto"}
              onClick={() => {
                setProfile("auto");
                if (activeProfile && activeProfile !== "auto") {
                  const prev = PROFILES.find((p) => p.id === activeProfile);
                  if (prev) applyActions(prev.restore);
                  lastProfileRef.current = null;
                  setActiveProfile(null);
                }
              }}
              label="Auto"
              desc="Detects games & battery"
              icon={<Sparkles className="h-4 w-4" />}
            />
            {PROFILES.map((p) => (
              <ProfileButton
                key={p.id}
                active={activeProfile === p.id || (profile === p.id && activeProfile === p.id)}
                onClick={() => applyProfile(p.id)}
                label={p.label}
                desc={p.desc}
                icon={
                  p.id === "gaming" ? (
                    <Gamepad2 className="h-4 w-4" />
                  ) : p.id === "battery" ? (
                    <BatteryCharging className="h-4 w-4" />
                  ) : p.id === "silent" ? (
                    <Zap className="h-4 w-4" />
                  ) : (
                    <Activity className="h-4 w-4" />
                  )
                }
                busy={busy === `profile:${p.id}`}
              />
            ))}
          </div>
          {game && (
            <p className="mt-2 text-[11px] text-success">
              Detected running game: <span className="font-semibold">{game.name}</span> (pid{" "}
              {game.pid}) —{" "}
              {profile === "auto" && enabled
                ? "gaming profile will engage"
                : "switch to Auto+Enable for auto-switch"}
            </p>
          )}
        </div>
      </Panel>

      <div className="grid gap-5 xl:grid-cols-2">
        {/* ======= BOTTLENECK DETECTOR ======= */}
        <Panel
          title="Bottleneck Detector"
          subtitle="Rule-based analysis of live telemetry"
          icon={<AlertTriangle className="h-4 w-4" />}
        >
          {bottlenecks.length === 0 ? (
            <div className="flex items-center gap-2 rounded-lg border border-success/30 bg-success/10 px-3 py-3 text-sm text-success">
              <CheckCircle2 className="h-4 w-4" /> No bottlenecks detected — system looks healthy.
            </div>
          ) : (
            <ul className="space-y-2.5">
              {bottlenecks.map((b: Bottleneck) => (
                <li key={b.id} className="rounded-lg border border-border bg-muted/20 p-3">
                  <div className="flex items-center gap-2">
                    <Badge
                      variant="outline"
                      className={cn(
                        "font-normal",
                        b.severity === "critical"
                          ? "border-destructive/40 text-destructive"
                          : b.severity === "warn"
                            ? "border-warning/40 text-warning"
                            : "border-info/40 text-info",
                      )}
                    >
                      {b.severity}
                    </Badge>
                    <span className="text-sm font-semibold">{b.title}</span>
                  </div>
                  <p className="mt-1.5 text-xs text-muted-foreground">{b.detail}</p>
                  <p className="mt-1 text-[11px] text-foreground/80">→ {b.suggestion}</p>
                  <FixButtons bottleneckId={b.id} run={run} />
                </li>
              ))}
            </ul>
          )}
        </Panel>

        {/* ======= OPTIMIZATION IQ ======= */}
        <Panel
          title="Optimization IQ"
          subtitle="What the brain has learned about YOUR machine"
          icon={<TrendingUp className="h-4 w-4" />}
        >
          <div className="flex items-center gap-4">
            <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-full border-4 border-primary/30">
              <div className="text-center">
                <div className="text-lg font-bold text-primary">{iqData.score}</div>
                <div className="text-[8px] uppercase text-muted-foreground">IQ</div>
              </div>
            </div>
            <div className="min-w-0 flex-1">
              <div className="text-sm font-semibold">Level: {iqData.level}</div>
              <p className="mt-1 text-xs text-muted-foreground">{iqData.insight}</p>
              <div className="mt-2 flex gap-3 text-[10px] text-muted-foreground">
                <span>{iq.experiments.length} experiments</span>
                <span>{iq.profileSwitches} profile switches</span>
                <span>{iq.tweaksApplied} tweaks logged</span>
              </div>
            </div>
          </div>
          {iq.experiments.length > 0 && (
            <div className="mt-4">
              <div className="mb-1.5 text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
                Experiment history
              </div>
              <ul className="max-h-36 space-y-1 overflow-auto">
                {[...iq.experiments]
                  .reverse()
                  .slice(0, 10)
                  .map((e, i) => (
                    <li
                      key={i}
                      className="flex items-center justify-between rounded-md bg-muted/30 px-2.5 py-1.5 text-[11px]"
                    >
                      <span className="truncate">{e.name}</span>
                      <span
                        className={cn(
                          "font-mono tabular-nums",
                          e.deltaPct >= 0 ? "text-success" : "text-destructive",
                        )}
                      >
                        {e.deltaPct >= 0 ? "+" : ""}
                        {e.deltaPct.toFixed(1)}% {e.kept ? "· kept" : "· reverted"}
                      </span>
                    </li>
                  ))}
              </ul>
            </div>
          )}
        </Panel>
      </div>

      <div className="grid gap-5 xl:grid-cols-2">
        {/* ======= PERFORMANCE EXPERIMENTS ======= */}
        <Panel
          title="Performance Experiments"
          subtitle="Measure → change → re-measure → keep only what works. Every change reversible."
          icon={<FlaskConical className="h-4 w-4" />}
        >
          <div className="grid gap-2 sm:grid-cols-2">
            {EXPERIMENTS.map((exp) => (
              <button
                key={exp.id}
                disabled={experiment.running}
                onClick={() => runExperiment(exp)}
                className="rounded-xl border border-border bg-card/50 p-3.5 text-left transition-colors hover:border-primary/50 hover:bg-primary/5 disabled:opacity-50"
              >
                <div className="flex items-center justify-between">
                  <span className="text-sm font-semibold">{exp.name}</span>
                  <Play className="h-3.5 w-3.5 text-primary" />
                </div>
                <p className="mt-1 text-[11px] leading-relaxed text-muted-foreground">{exp.desc}</p>
              </button>
            ))}
          </div>

          {experiment.running && (
            <div className="mt-4 rounded-lg border border-primary/30 bg-primary/5 p-3">
              <div className="flex items-center gap-2 text-sm font-medium text-primary">
                <RefreshCw className="h-4 w-4 animate-spin" /> {experiment.stage}
              </div>
              <p className="mt-1 text-[11px] text-muted-foreground">
                Running real CPU benchmark — this takes ~20-30s.
              </p>
            </div>
          )}

          {experiment.report && (
            <div className="mt-4 rounded-xl border border-border bg-muted/20 p-4">
              <div className="flex items-center justify-between">
                <span className="text-sm font-semibold">{experiment.report.name}</span>
                <Badge
                  className={cn(
                    "font-normal",
                    experiment.report.kept ? "bg-success" : "bg-warning",
                  )}
                >
                  {experiment.report.kept ? "KEPT — improvement" : "REVERTED — no gain"}
                </Badge>
              </div>
              <div className="mt-3 grid grid-cols-3 gap-2 text-center">
                <div className="rounded-lg bg-console/30 p-2">
                  <div className="text-[10px] uppercase text-muted-foreground">Before</div>
                  <div className="font-mono text-sm font-bold">
                    {experiment.report.before.toFixed(0)}ms
                  </div>
                </div>
                <div className="rounded-lg bg-console/30 p-2">
                  <div className="text-[10px] uppercase text-muted-foreground">After</div>
                  <div className="font-mono text-sm font-bold">
                    {experiment.report.after.toFixed(0)}ms
                  </div>
                </div>
                <div
                  className={cn(
                    "rounded-lg p-2",
                    experiment.report.delta >= 0 ? "bg-success/10" : "bg-destructive/10",
                  )}
                >
                  <div className="text-[10px] uppercase text-muted-foreground">Delta</div>
                  <div
                    className={cn(
                      "font-mono text-sm font-bold",
                      experiment.report.delta >= 0 ? "text-success" : "text-destructive",
                    )}
                  >
                    {experiment.report.delta >= 0 ? "+" : ""}
                    {experiment.report.delta.toFixed(1)}%
                  </div>
                </div>
              </div>
              <p className="mt-2 text-[11px] text-muted-foreground">
                CPU benchmark = fixed math loop; lower ms = faster.{" "}
                {experiment.report.kept
                  ? "The change measurably helped on YOUR hardware — recorded to Optimization IQ."
                  : "No measurable improvement — changes were automatically reverted."}
              </p>
            </div>
          )}
        </Panel>

        {/* ======= STUTTER HUNTER ======= */}
        <Panel
          title="Stutter Hunter"
          subtitle="Proxy micro-stutter detection — flags CPU/RAM/disk/process spikes in real time"
          icon={<Activity className="h-4 w-4" />}
          action={
            <Button
              variant={stutterOn ? "destructive" : "outline"}
              size="sm"
              className="h-8 gap-1.5 text-xs"
              onClick={() => setStutterOn(!stutterOn)}
            >
              <Activity className={cn("h-3.5 w-3.5", stutterOn && "animate-pulse")} />
              {stutterOn ? "Stop" : "Start hunting"}
            </Button>
          }
        >
          {!stutterOn ? (
            <p className="text-sm text-muted-foreground">
              Samples CPU, RAM, disk and per-process CPU every 1.5s and logs spike events — the same
              signals that cause frametime hitches. Enable during a game to catch what causes
              stutter. For true frametimes use RTSS/PresentMon in-game.
            </p>
          ) : (
            <>
              <div className="grid grid-cols-3 gap-2">
                <Spark data={cpuHist.current} color="var(--success)" />
                <Spark data={ramHist.current} color="var(--primary)" />
                <Spark data={diskHist.current} color="var(--warning)" />
              </div>
              <div className="mt-1 grid grid-cols-3 gap-2 text-center text-[10px] text-muted-foreground">
                <span>CPU</span>
                <span>RAM</span>
                <span>DISK</span>
              </div>
              <ScrollArea className="mt-3 h-44 rounded-lg border border-border bg-console/30 p-2">
                {stutterEvents.length === 0 ? (
                  <p className="p-2 text-center text-xs text-muted-foreground">
                    Hunting… no spikes yet.
                  </p>
                ) : (
                  <ul className="space-y-1">
                    {stutterEvents.map((e, i) => (
                      <li
                        key={i}
                        className="flex items-start gap-2 rounded px-2 py-1 text-[11px] hover:bg-muted/30"
                      >
                        <Badge
                          variant="outline"
                          className={cn(
                            "mt-0.5 shrink-0 px-1.5 py-0 text-[9px] font-normal",
                            e.kind === "cpu"
                              ? "border-destructive/40 text-destructive"
                              : e.kind === "ram"
                                ? "border-warning/40 text-warning"
                                : e.kind === "disk"
                                  ? "border-info/40 text-info"
                                  : "border-info/40 text-info",
                          )}
                        >
                          {e.kind}
                        </Badge>
                        <span className="flex-1">{e.msg}</span>
                        <span className="shrink-0 font-mono text-muted-foreground">
                          {new Date(e.ts).toLocaleTimeString()}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </ScrollArea>
            </>
          )}
        </Panel>
      </div>

      <div className="grid gap-5 xl:grid-cols-2">
        {/* ======= LOCAL AI (OLLAMA) ======= */}
        <Panel
          title="Local AI Analyst"
          subtitle="Optional — uses Ollama on localhost:11434 (uses your GPU if available)"
          icon={<Server className="h-4 w-4" />}
        >
          <Collapsible>
            <CollapsibleTrigger asChild>
              <Button variant="ghost" className="mb-2 h-7 gap-1 px-2 text-xs">
                Configure endpoint <ChevronDown className="h-3 w-3" />
              </Button>
            </CollapsibleTrigger>
            <CollapsibleContent>
              <div className="mb-3 grid gap-2 sm:grid-cols-2">
                <Input
                  value={ollamaUrl}
                  onChange={(e) => setOllamaUrl(e.target.value)}
                  placeholder="http://localhost:11434"
                  className="h-8 text-xs"
                />
                <Input
                  value={ollamaModel}
                  onChange={(e) => setOllamaModel(e.target.value)}
                  placeholder="model name e.g. llama3.2"
                  className="h-8 text-xs"
                />
              </div>
              <Button size="sm" variant="outline" className="mb-3 h-7 text-xs" onClick={saveOllama}>
                Save
              </Button>
            </CollapsibleContent>
          </Collapsible>
          <Button onClick={askAi} disabled={aiBusy || !stats} className="h-8 gap-1.5 text-xs">
            <Brain className="h-3.5 w-3.5" />
            {aiBusy ? "Analyzing…" : "Ask local AI about my PC"}
          </Button>
          {aiAnswer && (
            <div className="mt-3 rounded-lg border border-border bg-muted/20 p-3 text-xs leading-relaxed whitespace-pre-wrap">
              {aiAnswer}
            </div>
          )}
        </Panel>

        {/* ======= LIVE CONSOLE ======= */}
        <Panel
          title="Autopilot Console"
          subtitle="Everything the engine runs, streamed live"
          icon={<TerminalIcon />}
        >
          <pre className="max-h-64 overflow-auto rounded-lg border border-border bg-console/60 p-3 font-mono text-[10px] leading-relaxed text-success/80">
            {console_ || "Autopilot actions will appear here…"}
          </pre>
        </Panel>
      </div>

      <p className="text-center text-[11px] text-muted-foreground">
        Honest note: the "AI" is a deterministic engine + your real measurements — it doesn't
        pretend. Experiments prove whether a change helped on YOUR hardware or get reverted
        automatically. Connect Ollama for LLM-powered analysis on top.
      </p>
    </div>
  );
}

// =====================================================================
// Sub-components
// =====================================================================

function PowerIcon({ on }: { on: boolean }) {
  return on ? <CheckCircle2 className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />;
}

function TerminalIcon() {
  return <HardDrive className="h-4 w-4 rotate-90" />;
}

function MetricCard({
  icon,
  label,
  value,
  hist,
  color,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
  hist: number[];
  color: string;
}) {
  return (
    <div className="rounded-xl border border-border bg-muted/20 p-3">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-1.5 text-muted-foreground">
          {icon}
          <span className="text-[10px] font-medium uppercase tracking-wider">{label}</span>
        </div>
        <span className="font-mono text-sm font-bold tabular-nums">{value}</span>
      </div>
      <div className="mt-1.5">
        <Spark data={hist} color={color} h={36} />
      </div>
    </div>
  );
}

function ProfileButton({
  active,
  onClick,
  label,
  desc,
  icon,
  busy,
}: {
  active: boolean;
  onClick: () => void;
  label: string;
  desc: string;
  icon: React.ReactNode;
  busy?: boolean;
}) {
  return (
    <button
      onClick={onClick}
      disabled={busy}
      className={cn(
        "rounded-xl border p-3 text-left transition-all",
        active
          ? "border-primary/60 bg-primary/10"
          : "border-border bg-card/50 hover:border-border/80 hover:bg-muted/30",
        busy && "opacity-50",
      )}
    >
      <div className="flex items-center gap-2">
        <span className={cn(active ? "text-primary" : "text-muted-foreground")}>{icon}</span>
        <span className="text-sm font-semibold">{label}</span>
      </div>
      <p className="mt-1 line-clamp-2 text-[10px] leading-snug text-muted-foreground">{desc}</p>
    </button>
  );
}

function FixButtons({
  bottleneckId,
  run,
}: {
  bottleneckId: string;
  run: (s: string, admin?: boolean) => Promise<unknown>;
}) {
  const fixes: Record<string, { label: string; ids: string[] }[]> = {
    ram: [{ label: "Flush memory", ids: ["memoryFlush"] }],
    cpu: [{ label: "Gaming pack", ids: ["gameModeOn", "gameDvrOff"] }],
    disk: [{ label: "Cleanup temp", ids: [] }],
    uptime: [{ label: "Flush memory", ids: ["memoryFlush"] }],
    battery: [{ label: "Battery profile", ids: ["powerSaver"] }],
  };
  const list = fixes[bottleneckId] ?? [];
  if (!list.length) return null;
  return (
    <div className="mt-2 flex flex-wrap gap-1.5">
      {list.map((f) => (
        <Button
          key={f.label}
          variant="outline"
          size="sm"
          className="h-6 px-2 text-[10px]"
          onClick={() => {
            const script = f.ids
              .map((id) => actionScript(id))
              .filter(Boolean)
              .join("\n");
            if (script) run(script, f.ids.some(actionNeedsAdmin));
          }}
        >
          {f.label}
        </Button>
      ))}
    </div>
  );
}
