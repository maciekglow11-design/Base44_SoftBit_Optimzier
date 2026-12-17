import { BadgeCheck, KeyRound, TriangleAlert } from "lucide-react";

import { Button } from "@/components/ui/button";
import { useLicense } from "@/lib/license/context";
import { cn } from "@/lib/utils";

const STATUS: Record<string, { label: string; tone: string; icon: typeof BadgeCheck }> = {
  loading: { label: "Checking license…", tone: "bg-muted-foreground", icon: KeyRound },
  none: { label: "Not activated", tone: "bg-warning", icon: KeyRound },
  active: { label: "License active", tone: "bg-success", icon: BadgeCheck },
  grace: { label: "Offline lease — reconnect", tone: "bg-warning", icon: TriangleAlert },
  expired: { label: "Lease expired — sign in", tone: "bg-destructive", icon: TriangleAlert },
  device_mismatch: { label: "Bound to another PC", tone: "bg-destructive", icon: TriangleAlert },
};

/** Sidebar footer: who is signed in, and the way back into the activation screen. */
export function LicenseCard({ onOpen }: { onOpen: () => void }) {
  const license = useLicense();
  const status = STATUS[license.state.kind] ?? STATUS["none"]!;
  const Icon = status.icon;
  const email = license.state.license?.email;

  return (
    <div className="rounded-lg border border-border/70 bg-card/50 p-3">
      <div className="flex items-center gap-2">
        <span className={cn("h-1.5 w-1.5 rounded-full", status.tone)} />
        <span className="text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
          License
        </span>
      </div>
      <p className="mt-1.5 flex items-center gap-1.5 truncate text-xs font-medium">
        <Icon className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
        <span className="truncate">{email ?? status.label}</span>
      </p>
      <p className="mt-0.5 truncate text-[10px] text-muted-foreground">
        {email ? status.label : "Sign in with your store account"}
      </p>
      <Button variant="outline" size="sm" className="mt-2 h-7 w-full text-[11px]" onClick={onOpen}>
        {license.hasAccess ? "Manage license" : "Sign in"}
      </Button>
    </div>
  );
}
