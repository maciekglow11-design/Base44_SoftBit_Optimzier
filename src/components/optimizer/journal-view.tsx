import { useState } from "react";
import { formatDistanceToNow } from "date-fns";
import { BookOpenCheck, History, Trash2 } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { getCategory } from "@/lib/optimizer/tweaks";
import type { JournalEntry } from "@/hooks/use-journal";
import { EmptyState, Panel } from "./bits";

const ACTION_META: Record<JournalEntry["action"], { label: string; cls: string }> = {
  applied: { label: "Applied", cls: "border-emerald-500/30 bg-emerald-500/10 text-emerald-400" },
  scripted: { label: "Scripted", cls: "border-sky-500/30 bg-sky-500/10 text-sky-400" },
  reverted: { label: "Reverted", cls: "border-amber-500/30 bg-amber-500/10 text-amber-400" },
};

export function JournalView({
  entries,
  onClear,
}: {
  entries: JournalEntry[];
  onClear: () => void;
}) {
  const [confirming, setConfirming] = useState(false);

  return (
    <Panel
      title="Tweak Journal"
      subtitle="History of tweaks you marked as applied — stored locally in your browser"
      icon={<History className="h-4 w-4" />}
      action={
        entries.length > 0 && (
          <Button
            variant="outline"
            size="sm"
            className="h-8 text-xs text-destructive hover:text-destructive"
            onClick={() => {
              if (confirming) {
                onClear();
                setConfirming(false);
              } else {
                setConfirming(true);
                setTimeout(() => setConfirming(false), 2500);
              }
            }}
          >
            <Trash2 className="mr-1 h-3.5 w-3.5" />
            {confirming ? "Click again to confirm" : "Clear"}
          </Button>
        )
      }
    >
      {entries.length === 0 ? (
        <EmptyState
          icon={<BookOpenCheck className="h-8 w-8" />}
          title="No entries yet"
          hint="When you apply a tweak (or generate a script), mark it as applied in the Tweaks or Scripts tab to keep a local history here."
        />
      ) : (
        <ul className="max-h-[560px] space-y-2 overflow-auto pr-1">
          {entries.map((e) => {
            const meta = ACTION_META[e.action];
            const cat = getCategory(e.category as never);
            return (
              <li
                key={e.id}
                className="flex items-center justify-between gap-3 rounded-lg border border-border/60 bg-muted/20 px-3 py-2.5"
              >
                <div className="min-w-0">
                  <div className="truncate text-sm font-medium">{e.title}</div>
                  <div className="mt-0.5 text-[11px] text-muted-foreground">
                    {cat?.label ?? e.category} ·{" "}
                    {formatDistanceToNow(e.timestamp, { addSuffix: true })}
                  </div>
                </div>
                <Badge variant="outline" className={`shrink-0 font-normal ${meta.cls}`}>
                  {meta.label}
                </Badge>
              </li>
            );
          })}
        </ul>
      )}
    </Panel>
  );
}
