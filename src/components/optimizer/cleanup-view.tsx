import { useMemo, useState } from "react";
import {
  BrushCleaning,
  Check,
  ChevronDown,
  Copy,
  Download,
  FileCode2,
  HardDriveDownload,
  Plus,
  Sparkles,
} from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { cn } from "@/lib/utils";
import {
  buildScriptFromCleanups,
  copyText,
  downloadScript,
  scriptFilename,
} from "@/lib/optimizer/script";
import { CLEANUP_TOOLS, type CleanupTool } from "@/lib/optimizer/tweaks";
import { CodeBlock, Panel, RiskBadge } from "./bits";

function CleanupCard({
  tool,
  selected,
  onToggle,
}: {
  tool: CleanupTool;
  selected: boolean;
  onToggle: () => void;
}) {
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState(false);

  const copySnippet = async () => {
    if (await copyText(tool.ps1.join("\n"))) {
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    }
  };

  return (
    <Collapsible open={open} onOpenChange={setOpen}>
      <div
        className={cn(
          "rounded-xl border bg-card/50 transition-colors",
          selected ? "border-primary/50 bg-primary/5" : "border-border hover:border-border/80",
        )}
      >
        <div className="flex items-start gap-3 p-4">
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-sm font-semibold leading-tight">{tool.title}</h3>
              <RiskBadge risk={tool.risk} />
              {tool.admin && (
                <Badge
                  variant="outline"
                  className="border-info/30 bg-info/10 font-normal text-info"
                >
                  Admin
                </Badge>
              )}
              <Badge variant="secondary" className="font-normal">
                ~{tool.estimated}
              </Badge>
            </div>
            <p className="mt-1.5 text-xs leading-relaxed text-muted-foreground">
              {tool.description}
            </p>
            {tool.note && (
              <p className="mt-1.5 rounded-md border border-warning/20 bg-warning/5 px-2 py-1 text-[11px] text-warning/90">
                {tool.note}
              </p>
            )}
          </div>
          <div className="flex shrink-0 flex-col items-end gap-1.5">
            <CollapsibleTrigger asChild>
              <Button variant="ghost" size="sm" className="h-7 gap-1 px-2 text-xs">
                Script
                <ChevronDown
                  className={cn("h-3.5 w-3.5 transition-transform", open && "rotate-180")}
                />
              </Button>
            </CollapsibleTrigger>
            <Button
              variant={selected ? "secondary" : "outline"}
              size="sm"
              className="h-7 gap-1 px-2 text-xs"
              onClick={onToggle}
            >
              {selected ? <Check className="h-3.5 w-3.5" /> : <Plus className="h-3.5 w-3.5" />}
              {selected ? "Added" : "Add"}
            </Button>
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
            <CodeBlock code={tool.ps1.join("\n")} />
          </div>
        </CollapsibleContent>
      </div>
    </Collapsible>
  );
}

export function CleanupView() {
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [copied, setCopied] = useState(false);

  const tools = useMemo(() => CLEANUP_TOOLS.filter((t) => selected.has(t.id)), [selected]);

  const script = useMemo(() => buildScriptFromCleanups(tools), [tools]);
  const needsAdmin = tools.some((t) => t.admin);

  const toggle = (id: string) =>
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  const copy = async () => {
    if (await copyText(script)) {
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    }
  };

  return (
    <div className="grid gap-5">
      <Panel
        title="Cleanup Tools"
        subtitle="File cleanup is quarantined where possible. Recycle Bin and DISM changes have no file undo."
        icon={<BrushCleaning className="h-4 w-4" />}
      >
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {CLEANUP_TOOLS.map((t) => (
            <div key={t.id} className="flex flex-col">
              <CleanupCard tool={t} selected={selected.has(t.id)} onToggle={() => toggle(t.id)} />
            </div>
          ))}
        </div>
      </Panel>

      {tools.length > 0 && (
        <Panel
          title={`Cleanup Script (${tools.length})`}
          subtitle="Combined PowerShell — restore point and logging included"
          icon={<FileCode2 className="h-4 w-4" />}
          action={
            <div className="flex gap-2">
              <Button variant="outline" size="sm" className="h-8 gap-1.5 text-xs" onClick={copy}>
                {copied ? (
                  <Check className="h-3.5 w-3.5 text-success" />
                ) : (
                  <Copy className="h-3.5 w-3.5" />
                )}
                {copied ? "Copied" : "Copy"}
              </Button>
              <Button
                size="sm"
                className="h-8 gap-1.5 text-xs"
                onClick={() => downloadScript(scriptFilename("pc-cleanup"), script)}
              >
                <Download className="h-3.5 w-3.5" />
                Download .ps1
              </Button>
            </div>
          }
        >
          {needsAdmin && (
            <p className="mb-3 flex items-center gap-2 rounded-lg border border-info/30 bg-info/10 px-3 py-2 text-xs text-info">
              <HardDriveDownload className="h-4 w-4" /> Contains admin operations — run elevated.
            </p>
          )}
          <CodeBlock code={script} maxHeight="max-h-96" />
          <p className="mt-3 flex items-center gap-1.5 text-[11px] text-muted-foreground">
            <Sparkles className="h-3 w-3" />
            Tip: run DISM cleanup first, then SFC, then temp cleanup for maximum reclaimed space.
          </p>
        </Panel>
      )}
    </div>
  );
}
