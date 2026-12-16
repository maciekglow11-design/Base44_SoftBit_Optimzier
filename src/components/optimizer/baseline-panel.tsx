import { useState } from "react";
import { ArrowDownRight, ArrowUpRight, Minus, TimerReset, Trash2 } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { DesktopStats } from "@/lib/desktop";
import {
  buildSnapshot,
  compareSnapshots,
  formatChange,
  formatValue,
  type Snapshot,
} from "@/lib/optimizer/baseline";
import type { SystemInfo } from "@/lib/optimizer/system";
import { useBaseline } from "@/hooks/use-baseline";
import { Panel } from "./bits";

interface Props {
  stats: DesktopStats | null;
  info: SystemInfo | null;
}

function timeLabel(ts: number): string {
  return new Date(ts).toLocaleString(undefined, {
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
}

const VERDICT_CLASS = {
  better: "text-success",
  worse: "text-destructive",
  flat: "text-muted-foreground",
} as const;

const VERDICT_ICON = {
  better: ArrowUpRight,
  worse: ArrowDownRight,
  flat: Minus,
} as const;

/**
 * Compares two readings of the same machine — one saved before optimizing,
 * one taken now. It reports measured values only; it is not a game benchmark.
 */
export function BaselinePanel({ stats, info }: Props) {
  const { baseline, save, clear } = useBaseline();
  const [after, setAfter] = useState<Snapshot | null>(null);
  const live = stats != null && !stats.error;
  const rows = baseline && after ? compareSnapshots(baseline, after) : [];

  const capture = (mode: "baseline" | "after") => {
    const snapshot = buildSnapshot(stats, info);
    if (mode === "baseline") {
      save(snapshot);
      setAfter(null);
    } else {
      setAfter(snapshot);
    }
  };

  return (
    <Panel
      title="Before / after"
      subtitle="Two readings of this machine — measured values, not a benchmark score."
      icon={<TimerReset className="h-4 w-4" />}
      action={
        baseline && (
          <Button
            variant="ghost"
            size="sm"
            className="h-8 gap-1 text-xs text-muted-foreground"
            onClick={() => {
              clear();
              setAfter(null);
            }}
          >
            <Trash2 className="h-3.5 w-3.5" />
            Clear
          </Button>
        )
      }
    >
      {!baseline ? (
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <p className="max-w-xl text-xs leading-relaxed text-muted-foreground">
            Save a reading before you apply tweaks: free RAM, CPU load, disk activity, free disk
            space and battery level. Compare it later with the same numbers taken after a reboot —
            FPS is not measured here.
          </p>
          <Button
            size="sm"
            className="h-8 shrink-0 gap-1.5 text-xs"
            onClick={() => capture("baseline")}
            disabled={!live}
          >
            <TimerReset className="h-3.5 w-3.5" />
            Save baseline
          </Button>
        </div>
      ) : (
        <div className="grid gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="outline" className="font-normal text-muted-foreground">
              Baseline · {timeLabel(baseline.ts)}
            </Badge>
            <Button
              size="sm"
              className="h-8 gap-1.5 text-xs"
              onClick={() => capture("after")}
              disabled={!live}
            >
              <TimerReset className="h-3.5 w-3.5" />
              Compare with now
            </Button>
            {after && (
              <span className="text-[11px] text-muted-foreground">
                Second reading · {timeLabel(after.ts)}
              </span>
            )}
          </div>

          {after && rows.length === 0 && (
            <p className="rounded-lg border border-dashed border-border px-3 py-3 text-xs text-muted-foreground">
              Nothing comparable yet — real RAM, CPU and disk numbers come from the desktop app.
            </p>
          )}

          {rows.length > 0 && (
            <div className="overflow-hidden rounded-lg border border-border/70">
              <table className="w-full text-xs">
                <thead className="bg-muted/30 text-[10px] uppercase tracking-wider text-muted-foreground">
                  <tr>
                    <th className="px-3 py-2 text-left font-medium">Metric</th>
                    <th className="px-3 py-2 text-right font-medium">Before</th>
                    <th className="px-3 py-2 text-right font-medium">Now</th>
                    <th className="px-3 py-2 text-right font-medium">Change</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((row) => {
                    const Icon = VERDICT_ICON[row.verdict];
                    return (
                      <tr key={row.key} className="border-t border-border/60">
                        <td className="px-3 py-2">{row.label}</td>
                        <td className="px-3 py-2 text-right tabular-nums text-muted-foreground">
                          {formatValue(row.before, row.unit)}
                        </td>
                        <td className="px-3 py-2 text-right font-medium tabular-nums">
                          {formatValue(row.after, row.unit)}
                        </td>
                        <td
                          className={cn(
                            "px-3 py-2 text-right font-medium tabular-nums",
                            VERDICT_CLASS[row.verdict],
                          )}
                        >
                          <span className="inline-flex items-center gap-1">
                            <Icon className="h-3 w-3" />
                            {formatChange(row)}
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}

          <p className="text-[11px] leading-relaxed text-muted-foreground">
            {live
              ? "Take the second reading in the same conditions as the first — a browser tab or a game running changes every number."
              : "Real RAM, CPU and disk readings need the desktop app; the browser build cannot see them."}
          </p>
        </div>
      )}
    </Panel>
  );
}
