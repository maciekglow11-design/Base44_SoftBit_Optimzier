import { BatteryCharging, BatteryLow, Plug } from "lucide-react";

import { Switch } from "@/components/ui/switch";
import { getDesktop } from "@/lib/desktop";
import { BATTERY_AUTO_IDS, useBatteryAutoMode } from "@/lib/optimizer/auto-power";
import { TWEAKS } from "@/lib/optimizer/tweaks";
import { Panel } from "./bits";

const PACK = TWEAKS.filter((t) => BATTERY_AUTO_IDS.includes(t.id) && !t.admin);

/**
 * Watches the power source and keeps the user-level battery pack applied only
 * while the laptop is unplugged. Everything in the pack is a per-user setting,
 * so switching it never asks for administrator rights.
 */
export function BatteryModePanel() {
  const mode = useBatteryAutoMode();
  const desktop = !!getDesktop();

  const state = !mode.enabled
    ? "Off — nothing changes when you unplug."
    : mode.charging === null
      ? "Waiting for the battery reading…"
      : mode.active
        ? "On battery — background load reduced."
        : "On charger — full performance restored.";

  return (
    <Panel
      title="Automatic battery mode"
      subtitle="Applies a light background-load pack when the charger comes out, and reverts it when it goes back in."
      icon={<BatteryCharging className="h-4 w-4" />}
      action={
        <Switch
          checked={mode.enabled}
          onCheckedChange={mode.toggle}
          disabled={!desktop || mode.busy}
          aria-label="Automatic battery mode"
        />
      }
    >
      <div className="flex flex-wrap items-center gap-2 text-[11px] text-muted-foreground">
        <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-muted/30 px-2.5 py-1">
          {mode.charging === false ? (
            <BatteryLow className="h-3.5 w-3.5" />
          ) : (
            <Plug className="h-3.5 w-3.5" />
          )}
          {state}
        </span>
        {mode.message && <span className="text-foreground/80">{mode.message}</span>}
      </div>
      <p className="mt-2 text-[11px] leading-relaxed text-muted-foreground">
        Pack: {PACK.map((t) => t.title).join(" · ")}. All per-user and reversible.
        {!desktop && " Needs the desktop app to actually apply."}
      </p>
    </Panel>
  );
}
