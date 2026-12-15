import { useState, type ReactNode } from "react";
import { Check, Copy, ShieldAlert, ShieldCheck, TriangleAlert } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { RISK_META, type RiskLevel } from "@/lib/optimizer/tweaks";

export function RiskBadge({ risk }: { risk: RiskLevel }) {
  const meta = RISK_META[risk];
  const Icon = risk === "safe" ? ShieldCheck : risk === "moderate" ? TriangleAlert : ShieldAlert;
  const cls =
    risk === "safe"
      ? "border-success/30 bg-success/10 text-success"
      : risk === "moderate"
        ? "border-warning/30 bg-warning/10 text-warning"
        : "border-destructive/30 bg-destructive/10 text-destructive";
  return (
    <Badge variant="outline" className={cn("gap-1 font-normal", cls)}>
      <Icon className="h-3 w-3" />
      {meta.label}
    </Badge>
  );
}

export function CodeBlock({ code, maxHeight = "max-h-64" }: { code: string; maxHeight?: string }) {
  const [copied, setCopied] = useState(false);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {
      // clipboard unavailable — ignore
    }
  };

  return (
    <div className="group relative overflow-hidden rounded-lg border border-border bg-console/50">
      <Button
        size="icon"
        variant="ghost"
        className="absolute right-2 top-2 h-7 w-7 opacity-0 transition-opacity group-hover:opacity-100"
        onClick={copy}
        title="Copy to clipboard"
      >
        {copied ? <Check className="h-3.5 w-3.5 text-success" /> : <Copy className="h-3.5 w-3.5" />}
      </Button>
      <pre
        className={cn(
          "overflow-auto p-3 font-mono text-[11px] leading-relaxed text-success/90",
          maxHeight,
        )}
      >
        <code>{code}</code>
      </pre>
    </div>
  );
}

export function Panel({
  title,
  subtitle,
  icon,
  children,
  action,
  className,
}: {
  title: string;
  subtitle?: string;
  icon?: ReactNode;
  children: ReactNode;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <section className={cn("overflow-hidden border-b border-border/70", className)}>
      <header className="flex items-start justify-between gap-3 border-b border-border/50 px-1 py-5">
        <div className="flex items-center gap-3">
          {icon && (
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary/10 text-primary ring-1 ring-primary/20">
              {icon}
            </div>
          )}
          <div>
            <h2 className="text-sm font-semibold tracking-tight">{title}</h2>
            {subtitle && <p className="mt-0.5 text-xs text-muted-foreground">{subtitle}</p>}
          </div>
        </div>
        {action}
      </header>
      <div className="px-1 py-5">{children}</div>
    </section>
  );
}

export function EmptyState({
  icon,
  title,
  hint,
}: {
  icon: ReactNode;
  title: string;
  hint?: string;
}) {
  return (
    <div className="flex flex-col items-center justify-center gap-2 rounded-lg border border-dashed border-border py-10 text-center">
      <div className="text-muted-foreground/60">{icon}</div>
      <p className="text-sm font-medium">{title}</p>
      {hint && <p className="max-w-xs text-xs text-muted-foreground">{hint}</p>}
    </div>
  );
}
