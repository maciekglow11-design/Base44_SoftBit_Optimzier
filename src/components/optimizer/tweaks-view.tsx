import { useMemo, useState } from "react";
import {
  BatteryCharging,
  Check,
  CheckCircle2,
  ChevronDown,
  Copy,
  Cpu,
  Download,
  Filter,
  Flame,
  Gamepad2,
  Gauge,
  Hammer,
  ListChecks,
  Play,
  Rocket,
  RotateCcw,
  Search,
  ShieldCheck,
  Sparkles,
  Star,
  Terminal,
  Undo2,
  Wand2,
  Wifi,
  Wrench,
  Zap,
} from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { cn } from "@/lib/utils";
import { buildRevertScript, buildTweakScript, canRevert, copyText } from "@/lib/optimizer/script";
import { antiCheatWarning } from "@/lib/optimizer/tweak-state";
import { needsAdmin } from "@/lib/optimizer/tweak-admin";
import { tweakFits, VENDOR_LABEL } from "@/lib/optimizer/tweak-match";
import { fitWarning } from "@/lib/optimizer/tweak-fit";
import { findConflicts } from "@/lib/optimizer/conflicts";
import { useHardware } from "@/hooks/use-hardware";
import { getDesktop } from "@/lib/desktop";
import {
  CATEGORIES,
  PRESETS,
  TWEAKS,
  getCategory,
  type CategoryId,
  type Tweak,
} from "@/lib/optimizer/tweaks";
import type { JournalEntry } from "@/hooks/use-journal";
import { CodeBlock, Panel, RiskBadge } from "./bits";
import { BatteryModePanel } from "./battery-mode";
import { ConflictsPanel } from "./conflicts-panel";
import { GameProfilesPanel } from "./game-profiles";
import { SmartPicksPanel } from "./smart-picks";

interface Props {
  selected: Set<string>;
  onToggle: (id: string) => void;
  onSetSelected: (ids: string[]) => void;
  onClearSelection: () => void;
  onNavigate: (view: string) => void;
  addJournal: (e: Omit<JournalEntry, "id" | "timestamp">) => void;
  appliedIds: Set<string>;
}

const CATEGORY_ICONS: Record<CategoryId, React.ReactNode> = {
  performance: <Zap className="h-3.5 w-3.5" />,
  privacy: <ShieldCheck className="h-3.5 w-3.5" />,
  debloat: <Sparkles className="h-3.5 w-3.5" />,
  startup: <Rocket className="h-3.5 w-3.5" />,
  network: <Wand2 className="h-3.5 w-3.5" />,
  gaming: <Gamepad2 className="h-3.5 w-3.5" />,
  power: <BatteryCharging className="h-3.5 w-3.5" />,
  maintenance: <Wrench className="h-3.5 w-3.5" />,
};

const PRESET_ICONS: Record<string, React.ReactNode> = {
  "safe-fast": <Zap className="h-4 w-4" />,
  "privacy-max": <ShieldCheck className="h-4 w-4" />,
  "gaming-mode": <Gamepad2 className="h-4 w-4" />,
  "fps-beast": <Flame className="h-4 w-4" />,
  "extreme-fps": <Gauge className="h-4 w-4" />,
  "low-ping": <Wifi className="h-4 w-4" />,
  debloat: <Sparkles className="h-4 w-4" />,
  "max-performance": <Rocket className="h-4 w-4" />,
  "laptop-battery": <BatteryCharging className="h-4 w-4" />,
};

function TweakCard({
  tweak,
  checked,
  applied,
  fitNote,
  onToggle,
  addJournal,
}: {
  tweak: Tweak;
  checked: boolean;
  applied: boolean;
  fitNote: string | null;
  onToggle: () => void;
  addJournal: Props["addJournal"];
}) {
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const [running, setRunning] = useState(false);
  const [runState, setRunState] = useState<"idle" | "ok" | "fail">("idle");
  const api = getDesktop();
  const admin = needsAdmin(tweak);
  const script = tweak.ps1.join("\n");

  const copySnippet = async () => {
    if (await copyText(script)) {
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    }
  };

  const markApplied = () =>
    addJournal({
      tweakId: tweak.id,
      title: tweak.title,
      category: tweak.category,
      action: "applied",
    });

  const execute = async (code: string, after: () => void) => {
    if (!api || running) return;
    setRunning(true);
    setRunState("idle");
    try {
      const res = await api.runScript({ script: code, admin });
      // Success requires a verified helper result, including elevated operations.
      const ok = res.ok === true && res.code === 0;
      setRunState(ok ? "ok" : "fail");
      if (ok) after();
    } catch {
      setRunState("fail");
    } finally {
      setRunning(false);
    }
  };

  const runNow = () => execute(buildTweakScript(tweak), markApplied);

  const undoNow = () =>
    execute(buildRevertScript([tweak]), () =>
      addJournal({
        tweakId: tweak.id,
        title: tweak.title,
        category: tweak.category,
        action: "reverted",
      }),
    );

  return (
    <Collapsible open={open} onOpenChange={setOpen}>
      <div
        className={cn(
          "group overflow-hidden rounded-xl border bg-card/50 transition-all",
          checked
            ? "border-primary/60 bg-primary/[0.07] shadow-[0_0_0_1px] shadow-primary/20"
            : "border-border/80 hover:border-border",
          applied && "border-success/40",
        )}
      >
        <div className="flex items-start gap-3 p-4">
          <button
            onClick={onToggle}
            className={cn(
              "mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-md border transition-all",
              checked
                ? "border-primary bg-primary text-primary-foreground"
                : "border-muted-foreground/40 bg-transparent hover:border-primary/60",
            )}
            aria-label={`Select ${tweak.title}`}
          >
            {checked && <Check className="h-3.5 w-3.5" strokeWidth={3} />}
          </button>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-sm font-semibold leading-tight">{tweak.title}</h3>
              {applied && (
                <Badge className="gap-1 border-success/30 bg-success/15 font-normal text-success hover:bg-success/15">
                  <CheckCircle2 className="h-3 w-3" />
                  Verified configured
                </Badge>
              )}
              <RiskBadge risk={tweak.risk} />
              {admin && (
                <Badge
                  variant="outline"
                  className="border-info/30 bg-info/10 font-normal text-info"
                >
                  Admin
                </Badge>
              )}
              {tweak.reboot && (
                <Badge
                  variant="outline"
                  className="border-info/30 bg-info/10 font-normal text-info"
                >
                  Reboot
                </Badge>
              )}
              {tweak.vendor && (
                <Badge
                  variant="outline"
                  className="border-primary/30 bg-primary/10 font-normal text-primary"
                >
                  {VENDOR_LABEL[tweak.vendor]} only
                </Badge>
              )}
              {fitNote && (
                <Badge
                  variant="outline"
                  className="border-warning/30 bg-warning/10 font-normal text-warning"
                  title={fitNote}
                >
                  Not ideal here
                </Badge>
              )}
            </div>
            <p className="mt-1.5 text-xs leading-relaxed text-muted-foreground">
              {tweak.description}
            </p>
            {fitNote && <p className="mt-2 text-xs font-medium text-warning">{fitNote}</p>}
            {antiCheatWarning(tweak.id) && (
              <p className="mt-2 text-xs font-medium text-warning">{antiCheatWarning(tweak.id)}</p>
            )}
            {tweak.note && (
              <p className="mt-1.5 rounded-md border border-warning/20 bg-warning/5 px-2 py-1 text-[11px] text-warning/90">
                {tweak.note}
              </p>
            )}
            <div className="mt-2 flex flex-wrap items-center gap-1.5">
              {tweak.tags.map((tag) => (
                <span
                  key={tag}
                  className="rounded-full bg-muted px-2 py-0.5 text-[10px] text-muted-foreground"
                >
                  #{tag}
                </span>
              ))}
            </div>
          </div>
          <div className="flex shrink-0 flex-col items-end gap-1.5">
            {api && (
              <Button
                size="sm"
                className={cn(
                  "h-7 gap-1 px-2.5 text-xs",
                  runState === "ok"
                    ? "bg-success hover:bg-success"
                    : runState === "fail"
                      ? "bg-destructive hover:bg-destructive"
                      : "",
                )}
                onClick={runNow}
                disabled={running}
              >
                <Play className="h-3 w-3" />
                {running
                  ? "Running…"
                  : runState === "ok"
                    ? "Ran ✓"
                    : runState === "fail"
                      ? "Failed"
                      : "Run"}
              </Button>
            )}
            {api && applied && canRevert(tweak) && (
              <Button
                variant="outline"
                size="sm"
                className="h-7 gap-1 px-2.5 text-xs"
                onClick={undoNow}
                disabled={running}
                title="Restore the original value(s) saved before this tweak was applied"
              >
                <Undo2 className="h-3 w-3" />
                Undo
              </Button>
            )}
            <CollapsibleTrigger asChild>
              <Button variant="ghost" size="sm" className="h-7 gap-1 px-2 text-xs">
                Script
                <ChevronDown
                  className={cn("h-3.5 w-3.5 transition-transform", open && "rotate-180")}
                />
              </Button>
            </CollapsibleTrigger>
            <Button
              variant="ghost"
              size="sm"
              className="h-7 gap-1 px-2 text-xs text-muted-foreground"
              onClick={copySnippet}
            >
              {copied ? (
                <Check className="h-3.5 w-3.5 text-success" />
              ) : (
                <Copy className="h-3.5 w-3.5" />
              )}
              {copied ? "Copied" : "Copy"}
            </Button>
          </div>
        </div>
        <CollapsibleContent>
          <div className="border-t border-border/60 px-4 pb-4 pt-3">
            <CodeBlock code={script} />
            <div className="mt-2 flex items-center justify-between">
              <span className="text-[11px] text-muted-foreground">
                Manual activity entry — does not verify current Windows state.
              </span>
              <Button
                variant="ghost"
                size="sm"
                className="h-7 gap-1 px-2 text-xs text-muted-foreground"
                onClick={markApplied}
              >
                <Check className="h-3.5 w-3.5" />
                Log manual activity
              </Button>
            </div>
          </div>
        </CollapsibleContent>
      </div>
    </Collapsible>
  );
}

const STEPS = [
  {
    n: "1",
    title: "Pick tweaks",
    desc: "Check the box on anything you want — or grab a preset below.",
    icon: <ListChecks className="h-4 w-4" />,
  },
  {
    n: "2",
    title: "Build the script",
    desc: "We generate one safe PowerShell file with a restore point built in.",
    icon: <Terminal className="h-4 w-4" />,
  },
  {
    n: "3",
    title: "Run it",
    desc: "One click runs it in the app — Windows will ask for admin once.",
    icon: <Hammer className="h-4 w-4" />,
  },
];

export function TweaksView({
  selected,
  onToggle,
  onSetSelected,
  onClearSelection,
  onNavigate,
  addJournal,
  appliedIds,
}: Props) {
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<CategoryId | "all">("all");
  const [risk, setRisk] = useState<"all" | "safe" | "moderate" | "advanced">("all");
  const [hwOnly, setHwOnly] = useState(false);
  const desktop = !!getDesktop();
  const hardware = useHardware();

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return TWEAKS.filter((t) => {
      if (category !== "all" && t.category !== category) return false;
      if (risk !== "all" && t.risk !== risk) return false;
      if (hwOnly && (!tweakFits(t, hardware) || fitWarning(t, hardware))) return false;
      if (!q) return true;
      return (
        t.title.toLowerCase().includes(q) ||
        t.description.toLowerCase().includes(q) ||
        t.tags.some((tag) => tag.includes(q)) ||
        getCategory(t.category).label.toLowerCase().includes(q)
      );
    });
  }, [query, category, risk, hwOnly, hardware]);

  const filteredIds = filtered.map((t) => t.id);
  const allFilteredSelected = filteredIds.length > 0 && filteredIds.every((id) => selected.has(id));

  const toggleAllFiltered = () => {
    if (allFilteredSelected) {
      onSetSelected([...selected].filter((id) => !filteredIds.includes(id)));
    } else {
      onSetSelected([...new Set([...selected, ...filteredIds])]);
    }
  };

  const selBreakdown = useMemo(() => {
    let safe = 0,
      admin = 0,
      reboot = 0;
    for (const id of selected) {
      const t = TWEAKS.find((x) => x.id === id);
      if (!t) continue;
      if (needsAdmin(t)) admin++;
      if (t.reboot) reboot++;
      if (t.risk === "safe") safe++;
    }
    return { safe, admin, reboot };
  }, [selected]);

  // Tweaks in the current selection that fight each other or repeat the same write.
  const conflicts = useMemo(() => findConflicts(selected), [selected]);
  const hardConflicts = conflicts.filter((c) => c.kind === "exclusive").length;

  return (
    <div className="grid gap-5 pb-24">
      {/* ===== Hero: how it works ===== */}
      <Panel
        title="Optimize your PC in 3 steps"
        subtitle="Review changes first. Backups cover supported settings; restore points can be unavailable."
        icon={<Wand2 className="h-4 w-4" />}
      >
        <div className="grid gap-3 sm:grid-cols-3">
          {STEPS.map((s) => (
            <div
              key={s.n}
              className="flex items-start gap-3 rounded-xl border border-border/70 bg-muted/20 p-3.5"
            >
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary/15 font-bold text-primary">
                {s.n}
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-1.5 text-sm font-semibold">
                  <span className="text-primary">{s.icon}</span>
                  {s.title}
                </div>
                <p className="mt-0.5 text-[11px] leading-relaxed text-muted-foreground">{s.desc}</p>
              </div>
            </div>
          ))}
        </div>
        {!desktop && (
          <p className="mt-3 rounded-lg border border-info/20 bg-info/5 px-3 py-2 text-[11px] text-info">
            You're in browser mode — the <span className="font-semibold">Run</span> buttons need the
            desktop app (<code className="font-mono">npm run desktop</code>). You can still build
            scripts here and run them yourself in PowerShell.
          </p>
        )}
      </Panel>

      {/* ===== Presets ===== */}
      <Panel
        title="Quick Presets"
        subtitle="One click selects a curated bundle — review, then build."
        icon={<Sparkles className="h-4 w-4" />}
      >
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {PRESETS.map((p) => {
            const count = p.tweakIds.filter((id) => selected.has(id)).length;
            const total = p.tweakIds.length;
            const isRecommended = p.id === "safe-fast";
            return (
              <button
                key={p.id}
                onClick={() => {
                  const warning = antiCheatWarning(p.id);
                  if (
                    warning &&
                    !window.confirm(warning + " Continue selecting this advanced preset?")
                  )
                    return;
                  onSetSelected([...new Set([...selected, ...p.tweakIds])]);
                }}
                className={cn(
                  "group relative rounded-xl border p-4 text-left transition-all",
                  count === total
                    ? "border-success/50 bg-success/[0.07]"
                    : "border-border bg-card/50 hover:border-primary/50 hover:bg-primary/5",
                )}
              >
                {isRecommended && (
                  <span className="absolute right-3 top-3 inline-flex items-center gap-1 rounded-full bg-warning/15 px-2 py-0.5 text-[9px] font-bold uppercase tracking-wide text-warning">
                    <Star className="h-2.5 w-2.5" /> Start here
                  </span>
                )}
                <div className="flex items-center gap-2.5">
                  <div
                    className={cn(
                      "flex h-9 w-9 items-center justify-center rounded-lg",
                      count === total ? "bg-success/20 text-success" : "bg-primary/10 text-primary",
                    )}
                  >
                    {PRESET_ICONS[p.id] ?? <Wand2 className="h-4 w-4" />}
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-semibold">{p.label}</span>
                      {count > 0 && (
                        <Badge className="bg-primary/15 text-primary hover:bg-primary/15">
                          {count}/{total}
                        </Badge>
                      )}
                    </div>
                    <p className="mt-0.5 text-[11px] leading-snug text-muted-foreground">
                      {p.description}
                    </p>
                    {antiCheatWarning(p.id) && (
                      <p className="mt-2 text-[11px] font-medium text-warning">
                        {antiCheatWarning(p.id)}
                      </p>
                    )}
                  </div>
                </div>
                <div className="mt-3 flex items-center gap-1 text-[11px] font-medium text-primary opacity-0 transition-opacity group-hover:opacity-100">
                  <Download className="h-3 w-3" /> Add all {total} tweaks
                </div>
              </button>
            );
          })}
        </div>
      </Panel>

      {/* ===== Smart picks / game profiles / battery mode ===== */}
      <SmartPicksPanel
        hardware={hardware}
        selected={selected}
        appliedIds={appliedIds}
        onSetSelected={onSetSelected}
      />
      <GameProfilesPanel selected={selected} onSetSelected={onSetSelected} />
      <BatteryModePanel />

      {/* ===== Filters ===== */}
      <div className="flex flex-col gap-3">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search tweaks… (e.g. telemetry, gaming, dns)"
              className="pl-9"
            />
          </div>
          <div className="flex items-center gap-2">
            <Filter className="h-4 w-4 text-muted-foreground" />
            <div className="flex flex-wrap gap-1.5">
              <FilterChip
                active={risk === "all"}
                onClick={() => setRisk("all")}
                label="All risks"
              />
              <FilterChip
                active={risk === "safe"}
                onClick={() => setRisk("safe")}
                label="Safe"
                dot="bg-success"
              />
              <FilterChip
                active={risk === "moderate"}
                onClick={() => setRisk("moderate")}
                label="Moderate"
                dot="bg-warning"
              />
              <FilterChip
                active={risk === "advanced"}
                onClick={() => setRisk("advanced")}
                label="Advanced"
                dot="bg-destructive"
              />
              <FilterChip
                active={hwOnly}
                onClick={() => setHwOnly((v) => !v)}
                label="Fits my PC"
                icon={<Cpu className="h-3 w-3" />}
              />
            </div>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          <FilterChip
            active={category === "all"}
            onClick={() => setCategory("all")}
            label={`All (${TWEAKS.length})`}
          />
          {CATEGORIES.map((c) => {
            const count = TWEAKS.filter((t) => t.category === c.id).length;
            return (
              <FilterChip
                key={c.id}
                active={category === c.id}
                onClick={() => setCategory(category === c.id ? "all" : c.id)}
                label={`${c.label} (${count})`}
                icon={CATEGORY_ICONS[c.id]}
              />
            );
          })}
          <div className="ml-auto flex items-center gap-2">
            <Button variant="outline" size="sm" onClick={toggleAllFiltered} className="h-8 text-xs">
              {allFilteredSelected ? "Deselect filtered" : "Select filtered"}
            </Button>
            <Button
              variant="ghost"
              size="sm"
              onClick={onClearSelection}
              className="h-8 text-xs text-muted-foreground"
            >
              <RotateCcw className="mr-1 h-3.5 w-3.5" />
              Clear all
            </Button>
          </div>
        </div>
        <p className="text-[11px] text-muted-foreground">
          Showing <span className="font-semibold text-foreground">{filtered.length}</span> of{" "}
          {TWEAKS.length} tweaks ·{" "}
          <span className="font-semibold text-foreground">{selected.size}</span> selected
          {appliedIds.size > 0 && (
            <>
              {" "}
              · <span className="font-semibold text-success">{appliedIds.size}</span> verified
              configured
            </>
          )}
        </p>
      </div>

      {/* ===== Conflicts in the current selection ===== */}
      <ConflictsPanel conflicts={conflicts} selected={selected} onSetSelected={onSetSelected} />

      {/* ===== Tweak list ===== */}
      <div className="space-y-2.5">
        {filtered.length === 0 && (
          <div className="rounded-xl border border-dashed border-border py-14 text-center text-sm text-muted-foreground">
            No tweaks match your filters — try clearing the search.
          </div>
        )}
        {filtered.map((t) => (
          <TweakCard
            key={t.id}
            tweak={t}
            checked={selected.has(t.id)}
            applied={appliedIds.has(t.id)}
            fitNote={fitWarning(t, hardware)}
            onToggle={() => onToggle(t.id)}
            addJournal={addJournal}
          />
        ))}
      </div>

      {/* ===== Sticky action bar ===== */}
      <div className="sticky bottom-4 z-10">
        <div className="flex flex-col gap-3 rounded-2xl border border-border/80 bg-card/90 p-4 shadow-2xl shadow-console/40 backdrop-blur-md sm:flex-row sm:items-center">
          <div className="flex items-center gap-3">
            <div
              className={cn(
                "flex h-10 w-10 items-center justify-center rounded-xl",
                selected.size > 0 ? "bg-primary/15 text-primary" : "bg-muted text-muted-foreground",
              )}
            >
              <ListChecks className="h-5 w-5" />
            </div>
            <div>
              <div className="text-sm font-bold">
                {selected.size === 0
                  ? "Nothing selected yet"
                  : `${selected.size} tweak${selected.size === 1 ? "" : "s"} selected`}
              </div>
              {selected.size > 0 && (
                <div className="text-[11px] text-muted-foreground">
                  {selBreakdown.safe} safe · {selBreakdown.admin} need admin
                  {selBreakdown.reboot > 0 && ` · ${selBreakdown.reboot} need reboot`}
                  {hardConflicts > 0 && (
                    <span className="text-destructive">
                      {" "}
                      · {hardConflicts} conflict{hardConflicts === 1 ? "" : "s"}
                    </span>
                  )}
                </div>
              )}
            </div>
          </div>
          <div className="flex flex-1 items-center justify-end gap-2">
            {selected.size > 0 && (
              <>
                {!desktop && (
                  <span className="hidden text-[11px] text-muted-foreground sm:block">
                    Browser mode — build a .ps1 to run manually
                  </span>
                )}
                <Button
                  size="lg"
                  className="h-10 gap-2 px-5 font-semibold shadow-lg shadow-primary/20"
                  onClick={() => onNavigate("scripts")}
                >
                  <Terminal className="h-4 w-4" />
                  Build &amp; run script
                </Button>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

function FilterChip({
  active,
  onClick,
  label,
  icon,
  dot,
}: {
  active: boolean;
  onClick: () => void;
  label: string;
  icon?: React.ReactNode;
  dot?: string;
}) {
  return (
    <button
      onClick={onClick}
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium transition-colors",
        active
          ? "border-primary/60 bg-primary/10 text-primary"
          : "border-border bg-muted/30 text-muted-foreground hover:text-foreground",
      )}
    >
      {dot && <span className={cn("h-1.5 w-1.5 rounded-full", dot)} />}
      {icon}
      {label}
    </button>
  );
}
