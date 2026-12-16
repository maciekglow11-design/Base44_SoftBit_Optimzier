import { Check, Cpu, Plus, Sparkles } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { pickReason, recommendTweaks } from "@/lib/optimizer/recommend";
import { VENDOR_LABEL, type HardwareProfile } from "@/lib/optimizer/tweak-match";
import { Panel } from "./bits";

interface Props {
  hardware: HardwareProfile;
  selected: Set<string>;
  appliedIds: Set<string>;
  onSetSelected: (ids: string[]) => void;
}

/**
 * Shortlist built from the detected hardware. It is a suggestion only —
 * nothing is applied from here, a pick just gets checked in the catalog.
 */
export function SmartPicksPanel({ hardware, selected, appliedIds, onSetSelected }: Props) {
  const picks = recommendTweaks(hardware, appliedIds);
  const pending = picks.filter((p) => !selected.has(p.id));
  const detected = hardware.gpuName
    ? `${hardware.vendor ? VENDOR_LABEL[hardware.vendor] : "GPU"} detected`
    : "GPU not detected";

  return (
    <Panel
      title="Smart picks for this PC"
      subtitle={`${detected}${hardware.laptop ? " · laptop" : ""} — safe changes only, nothing that needs a reboot.`}
      icon={<Sparkles className="h-4 w-4" />}
      action={
        pending.length > 0 && (
          <Button
            variant="outline"
            size="sm"
            className="h-8 text-xs"
            onClick={() => onSetSelected([...new Set([...selected, ...pending.map((p) => p.id)])])}
          >
            <Plus className="mr-1 h-3.5 w-3.5" />
            Select {pending.length}
          </Button>
        )
      }
    >
      {picks.length === 0 ? (
        <p className="flex items-center gap-2 rounded-xl border border-dashed border-border px-3 py-4 text-xs text-muted-foreground">
          <Cpu className="h-3.5 w-3.5" />
          Nothing left to suggest — everything that fits this PC is already applied.
        </p>
      ) : (
        <div className="flex flex-wrap gap-2">
          {picks.map((t) => {
            const checked = selected.has(t.id);
            return (
              <button
                key={t.id}
                onClick={() =>
                  onSetSelected(
                    checked ? [...selected].filter((id) => id !== t.id) : [...selected, t.id],
                  )
                }
                className={cn(
                  "group inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-left text-xs transition-colors",
                  checked
                    ? "border-success/50 bg-success/[0.08] text-foreground"
                    : "border-border bg-muted/30 text-muted-foreground hover:border-primary/40 hover:text-foreground",
                )}
              >
                {checked ? (
                  <Check className="h-3.5 w-3.5 text-success" />
                ) : (
                  <Plus className="h-3.5 w-3.5" />
                )}
                <span className="font-medium">{t.title}</span>
                <Badge
                  variant="secondary"
                  className="bg-background/60 px-1.5 py-0 text-[9px] font-medium text-muted-foreground"
                >
                  {pickReason(t, hardware)}
                </Badge>
              </button>
            );
          })}
        </div>
      )}
    </Panel>
  );
}
