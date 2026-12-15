import { useMemo, useState } from "react";
import {
  AlertTriangle,
  Check,
  Copy,
  Download,
  FileCode2,
  Info,
  ListChecks,
  Play,
  RotateCcw,
  ShieldCheck,
  Trash2,
  Terminal,
} from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import {
  buildRevertScript,
  buildScriptFromTweaks,
  copyText,
  downloadScript,
  scriptFilename,
} from "@/lib/optimizer/script";
import { getTweak } from "@/lib/optimizer/tweaks";
import type { JournalEntry } from "@/hooks/use-journal";
import { useRunScript } from "@/lib/optimizer/desktop-hooks";
import { CodeBlock, EmptyState, Panel, RiskBadge } from "./bits";

interface Props {
  selected: Set<string>;
  onToggle: (id: string) => void;
  onClearSelection: () => void;
  onNavigate: (view: string) => void;
  addJournal: (e: Omit<JournalEntry, "id" | "timestamp">) => void;
}

export function ScriptsView({
  selected,
  onToggle,
  onClearSelection,
  onNavigate,
  addJournal,
}: Props) {
  const [copied, setCopied] = useState(false);
  const [marked, setMarked] = useState(false);
  const runner = useRunScript();

  const tweaks = useMemo(
    () => [...selected].map((id) => getTweak(id)).filter((t): t is NonNullable<typeof t> => !!t),
    [selected],
  );

  const script = useMemo(() => buildScriptFromTweaks(tweaks), [tweaks]);
  const undoScript = useMemo(() => buildRevertScript(tweaks), [tweaks]);
  const needsAdmin = tweaks.some((t) => t.admin);
  const needsReboot = tweaks.some((t) => t.reboot);
  const advancedCount = tweaks.filter((t) => t.risk === "advanced").length;

  const copy = async () => {
    if (await copyText(script)) {
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    }
  };

  const download = () => downloadScript(scriptFilename("pc-optimizer"), script);
  const downloadUndo = () => downloadScript(scriptFilename("pc-optimizer-UNDO"), undoScript);

  const undoNow = async () => {
    const res = await runner.run(undoScript, true);
    if (res.ok) {
      for (const t of tweaks) {
        addJournal({ tweakId: t.id, title: t.title, category: t.category, action: "reverted" });
      }
    }
  };

  const markAllApplied = () => {
    for (const t of tweaks) {
      addJournal({
        tweakId: t.id,
        title: t.title,
        category: t.category,
        action: "applied",
      });
    }
    setMarked(true);
    setTimeout(() => setMarked(false), 2000);
  };

  const runNow = async (admin: boolean) => {
    const res = await runner.run(script, admin);
    if (res.ok && res.code === 0) {
      for (const t of tweaks) {
        addJournal({
          tweakId: t.id,
          title: t.title,
          category: t.category,
          action: "scripted",
        });
      }
    }
  };

  if (tweaks.length === 0) {
    return (
      <Panel
        title="Script Builder"
        subtitle="Nothing selected yet"
        icon={<FileCode2 className="h-4 w-4" />}
      >
        <EmptyState
          icon={<ListChecks className="h-8 w-8" />}
          title="No tweaks selected"
          hint="Head to the Tweaks tab, pick a preset or select individual tweaks, then come back here to build your PowerShell script."
        />
        <div className="mt-4 text-center">
          <Button onClick={() => onNavigate("tweaks")}>Browse tweaks</Button>
        </div>
      </Panel>
    );
  }

  return (
    <div className="grid gap-5">
      {/* Warnings */}
      <div className="grid gap-3 sm:grid-cols-3">
        <div
          className={cn(
            "flex items-start gap-2.5 rounded-xl border p-3.5 text-xs",
            needsAdmin
              ? "border-info/30 bg-info/10 text-info"
              : "border-border bg-muted/30 text-muted-foreground",
          )}
        >
          <Info className="mt-0.5 h-4 w-4 shrink-0" />
          <span>
            {needsAdmin
              ? "Contains admin tweaks — run PowerShell as Administrator."
              : "No admin rights required for this selection."}
          </span>
        </div>
        <div
          className={cn(
            "flex items-start gap-2.5 rounded-xl border p-3.5 text-xs",
            needsReboot
              ? "border-info/30 bg-info/10 text-info"
              : "border-border bg-muted/30 text-muted-foreground",
          )}
        >
          <RotateCcw className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{needsReboot ? "Reboot recommended after running." : "No reboot required."}</span>
        </div>
        <div
          className={cn(
            "flex items-start gap-2.5 rounded-xl border p-3.5 text-xs",
            advancedCount > 0
              ? "border-destructive/30 bg-destructive/10 text-destructive"
              : "border-border bg-muted/30 text-muted-foreground",
          )}
        >
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>
            {advancedCount > 0
              ? `${advancedCount} advanced tweak${advancedCount > 1 ? "s" : ""} included — read the notes carefully.`
              : "All selected tweaks are safe or moderate."}
          </span>
        </div>
      </div>

      <div className="grid gap-5 xl:grid-cols-5">
        {/* Selection list */}
        <Panel
          title={`Selected (${tweaks.length})`}
          subtitle="Click × to remove a tweak"
          icon={<ListChecks className="h-4 w-4" />}
          className="xl:col-span-2"
        >
          <ul className="max-h-[480px] space-y-2 overflow-auto pr-1">
            {tweaks.map((t) => (
              <li
                key={t.id}
                className="flex items-center justify-between gap-2 rounded-lg border border-border/60 bg-muted/20 px-3 py-2"
              >
                <div className="min-w-0">
                  <div className="truncate text-xs font-medium">{t.title}</div>
                  <div className="mt-0.5 flex items-center gap-1.5">
                    <RiskBadge risk={t.risk} />
                    {t.admin && (
                      <Badge variant="outline" className="px-1.5 py-0 text-[9px]">
                        admin
                      </Badge>
                    )}
                  </div>
                </div>
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-6 w-6 shrink-0 text-muted-foreground hover:text-destructive"
                  onClick={() => onToggle(t.id)}
                  title="Remove"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </Button>
              </li>
            ))}
          </ul>
          <Button
            variant="outline"
            size="sm"
            className="mt-3 w-full text-xs"
            onClick={onClearSelection}
          >
            Clear selection
          </Button>
        </Panel>

        {/* Script */}
        <Panel
          title="Generated PowerShell"
          subtitle="Backups and local transcript; verify settings after completion"
          icon={<FileCode2 className="h-4 w-4" />}
          className="xl:col-span-3"
          action={
            <div className="flex flex-wrap gap-2">
              {runner.isDesktop && (
                <>
                  <Button
                    size="sm"
                    className="h-8 gap-1.5 bg-success text-xs text-foreground hover:bg-success"
                    onClick={() => runNow(false)}
                    disabled={runner.running || needsAdmin}
                  >
                    <Play className="h-3.5 w-3.5" />
                    {runner.running && !needsAdmin ? "Running…" : "Run in app"}
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    className="h-8 gap-1.5 border-info/40 text-xs text-info hover:bg-info/10"
                    onClick={() => runNow(true)}
                    disabled={runner.running}
                    title="Runs as Administrator via UAC prompt"
                  >
                    <ShieldCheck className="h-3.5 w-3.5" />
                    Run as admin (UAC)
                  </Button>
                </>
              )}
              <Button variant="outline" size="sm" className="h-8 gap-1.5 text-xs" onClick={copy}>
                {copied ? (
                  <Check className="h-3.5 w-3.5 text-success" />
                ) : (
                  <Copy className="h-3.5 w-3.5" />
                )}
                {copied ? "Copied" : "Copy"}
              </Button>
              <Button size="sm" className="h-8 gap-1.5 text-xs" onClick={download}>
                <Download className="h-3.5 w-3.5" />
                Download .ps1
              </Button>
              {runner.isDesktop && (
                <Button
                  variant="outline"
                  size="sm"
                  className="h-8 gap-1.5 text-xs"
                  onClick={undoNow}
                  disabled={runner.running}
                  title="Restores the original values saved before these tweaks ran (admin)"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  Undo selected
                </Button>
              )}
              <Button
                variant="outline"
                size="sm"
                className="h-8 gap-1.5 text-xs"
                onClick={downloadUndo}
                title="Download a script that reverts these tweaks"
              >
                <Download className="h-3.5 w-3.5" />
                Undo .ps1
              </Button>
              <Button
                variant="secondary"
                size="sm"
                className="h-8 gap-1.5 text-xs"
                onClick={markAllApplied}
              >
                {marked ? (
                  <Check className="h-3.5 w-3.5 text-success" />
                ) : (
                  <Check className="h-3.5 w-3.5" />
                )}
                {marked ? "Logged!" : "Log manual activity"}
              </Button>
            </div>
          }
        >
          <CodeBlock code={script} maxHeight="max-h-[520px]" />
          <div className="mt-3 rounded-lg border border-border bg-muted/30 p-3 text-[11px] leading-relaxed text-muted-foreground">
            <span className="font-medium text-foreground">How to run:</span> Save as{" "}
            <code className="rounded bg-console/40 px-1">.ps1</code>, right-click →{" "}
            <span className="text-foreground">Run with PowerShell</span> (as admin if flagged), or
            open an elevated terminal and run{" "}
            <code className="rounded bg-console/40 px-1">
              powershell -ExecutionPolicy Bypass -File script.ps1
            </code>
            . The script creates a restore point, saves the original value of every setting it
            changes (so Undo works) and logs everything to your Desktop.
          </div>

          {runner.isDesktop && (
            <div className="mt-4">
              <div className="mb-1.5 flex items-center justify-between text-[11px] text-muted-foreground">
                <span className="flex items-center gap-1.5">
                  <Terminal className="h-3.5 w-3.5" />
                  Live console{" "}
                  {runner.done && (runner.done.ok ? "— finished OK" : "— finished with errors")}
                </span>
                {runner.output && (
                  <button className="hover:text-foreground" onClick={runner.clear}>
                    clear
                  </button>
                )}
              </div>
              <pre className="max-h-56 overflow-auto rounded-lg border border-border bg-console/60 p-3 font-mono text-[11px] leading-relaxed text-success/90">
                {runner.output || "Output will appear here when you run the script…"}
              </pre>
            </div>
          )}
        </Panel>
      </div>
    </div>
  );
}
