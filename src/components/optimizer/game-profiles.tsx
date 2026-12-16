import { useState } from "react";

import { ChevronDown, Gamepad2 } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { GAME_PRESETS } from "@/lib/optimizer/game-presets";
import { Panel } from "./bits";

interface Props {
  selected: Set<string>;
  onSetSelected: (ids: string[]) => void;
}

const COLLAPSED = 6;

/**
 * Per-game profiles: each card is a curated tweak selection for one title.
 * Clicking a card only checks the boxes — review and build the script as usual.
 */
export function GameProfilesPanel({ selected, onSetSelected }: Props) {
  const [expanded, setExpanded] = useState(false);
  const shown = expanded ? GAME_PRESETS : GAME_PRESETS.slice(0, COLLAPSED);

  return (
    <Panel
      title="Game profiles"
      subtitle="A tuned selection per title — competitive shooters, battle royales, MOBAs and heavy open worlds."
      icon={<Gamepad2 className="h-4 w-4" />}
      action={
        GAME_PRESETS.length > COLLAPSED && (
          <Button
            variant="ghost"
            size="sm"
            className="h-8 gap-1 text-xs text-muted-foreground"
            onClick={() => setExpanded((v) => !v)}
          >
            {expanded ? "Show less" : `All ${GAME_PRESETS.length} games`}
            <ChevronDown
              className={cn("h-3.5 w-3.5 transition-transform", expanded && "rotate-180")}
            />
          </Button>
        )
      }
    >
      <div className="grid gap-2.5 sm:grid-cols-2 xl:grid-cols-3">
        {shown.map((g) => {
          const count = g.tweakIds.filter((id) => selected.has(id)).length;
          const total = g.tweakIds.length;
          const complete = count === total;
          return (
            <button
              key={g.id}
              onClick={() => onSetSelected([...new Set([...selected, ...g.tweakIds])])}
              title={g.note}
              className={cn(
                "rounded-xl border p-3.5 text-left transition-colors",
                complete
                  ? "border-success/50 bg-success/[0.06]"
                  : "border-border bg-card/50 hover:border-primary/40 hover:bg-primary/5",
              )}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="truncate text-sm font-semibold">{g.game}</div>
                  <div className="mt-0.5 truncate text-[10px] text-muted-foreground">
                    {g.genre} · {g.exe}
                  </div>
                </div>
                <Badge
                  variant="secondary"
                  className={cn(
                    "shrink-0 px-1.5 py-0 text-[10px]",
                    complete
                      ? "bg-success/15 text-success"
                      : count > 0
                        ? "bg-primary/15 text-primary"
                        : "bg-muted text-muted-foreground",
                  )}
                >
                  {count}/{total}
                </Badge>
              </div>
              <p className="mt-2 line-clamp-2 text-[11px] leading-snug text-muted-foreground">
                {g.blurb}
              </p>
            </button>
          );
        })}
      </div>
    </Panel>
  );
}
