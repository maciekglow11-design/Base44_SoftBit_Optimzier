import { AlertTriangle, Copy, X } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { keepFirst, type TweakConflict } from "@/lib/optimizer/conflicts";
import { TWEAKS } from "@/lib/optimizer/tweaks";

interface Props {
  conflicts: TweakConflict[];
  selected: Set<string>;
  onSetSelected: (ids: string[]) => void;
}

const TITLES = new Map(TWEAKS.map((t) => [t.id, t.title]));

/**
 * Shown only when the current selection contains tweaks that fight each other.
 * Nothing is removed automatically — the user picks which side to keep.
 */
export function ConflictsPanel({ conflicts, selected, onSetSelected }: Props) {
  if (conflicts.length === 0) return null;

  const drop = (id: string) => onSetSelected([...selected].filter((x) => x !== id));

  return (
    <div className="rounded-xl border border-warning/30 bg-warning/[0.06] p-4">
      <div className="flex items-center gap-2">
        <AlertTriangle className="h-4 w-4 text-warning" />
        <h3 className="text-sm font-semibold">
          {conflicts.length} thing{conflicts.length === 1 ? "" : "s"} to sort out in your selection
        </h3>
      </div>
      <ul className="mt-3 space-y-3">
        {conflicts.map((c) => (
          <li key={c.label} className="rounded-lg border border-border/70 bg-card/60 p-3">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-semibold">{c.label}</span>
              <Badge
                variant="outline"
                className={cn(
                  "font-normal",
                  c.kind === "exclusive"
                    ? "border-destructive/30 bg-destructive/10 text-destructive"
                    : "border-border text-muted-foreground",
                )}
              >
                {c.kind === "exclusive" ? "conflict" : "overlap"}
              </Badge>
            </div>
            <p className="mt-1 text-[11px] leading-relaxed text-muted-foreground">{c.detail}</p>
            <div className="mt-2 flex flex-wrap items-center gap-1.5">
              {c.ids.map((id) => (
                <span
                  key={id}
                  className="inline-flex items-center gap-1 rounded-full border border-border bg-muted/40 py-0.5 pl-2.5 pr-1 text-[11px]"
                >
                  {TITLES.get(id) ?? id}
                  <button
                    onClick={() => drop(id)}
                    className="rounded-full p-0.5 text-muted-foreground hover:bg-destructive/15 hover:text-destructive"
                    aria-label={`Remove ${TITLES.get(id) ?? id} from the selection`}
                  >
                    <X className="h-3 w-3" />
                  </button>
                </span>
              ))}
              {c.ids.length > 1 && (
                <Button
                  variant="ghost"
                  size="sm"
                  className="h-6 gap-1 px-2 text-[11px] text-muted-foreground"
                  onClick={() => onSetSelected(keepFirst(selected, c))}
                >
                  <Copy className="h-3 w-3" />
                  Keep only “{TITLES.get(c.ids[0] ?? "") ?? c.ids[0]}”
                </Button>
              )}
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
