import { Link } from "@tanstack/react-router";
import {
  ArrowRight,
  Brain,
  Check,
  Download,
  LayoutDashboard,
  ListChecks,
  Minus,
  ShieldCheck,
  SlidersHorizontal,
  Square,
  Undo2,
  X,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import logo from "@/assets/softbit-logo.png.asset.json";

const COUNTS = [
  { value: "184", label: "tweaks in the library" },
  { value: "114", label: "rated safe" },
  { value: "11", label: "game profiles" },
  { value: "3 days", label: "of offline use" },
];

export function Hero() {
  return (
    <section className="border-b border-border">
      <div className="mx-auto max-w-6xl px-5 pb-14 pt-12 sm:pb-20 sm:pt-20">
        <div className="grid items-center gap-12 lg:grid-cols-[1fr_1.02fr] lg:gap-14">
          <div>
            <p className="font-mono text-[11px] tracking-wide text-muted-foreground">
              Windows 10 &amp; 11 · 64-bit · closed beta
            </p>
            <h1 className="mt-4 text-[2.5rem] font-semibold leading-[1.04] tracking-tight sm:text-[3.3rem]">
              Windows tuning that <span className="text-primary">keeps receipts.</span>
            </h1>
            <p className="mt-5 max-w-lg text-[15px] leading-relaxed text-muted-foreground sm:text-base">
              SoftBit reads what is actually running on your PC, proposes changes that fit the
              hardware in front of it, and saves the previous state before it touches anything.
              Don&apos;t like the result? Put it back.
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-3">
              <Button asChild size="lg" className="h-11 px-5">
                <Link to="/pobierz">
                  <Download /> Download installer
                </Link>
              </Button>
              <Button asChild size="lg" variant="outline" className="h-11 px-5">
                <Link to="/aplikacja">
                  Open the app <ArrowRight />
                </Link>
              </Button>
            </div>
            <p className="mt-4 font-mono text-[11px] leading-relaxed text-muted-foreground">
              139 MB · unsigned beta build · SmartScreen will ask
            </p>
          </div>
          <AppWindow />
        </div>

        <dl className="mt-14 grid grid-cols-2 gap-y-5 border-t border-border pt-6 sm:mt-16 sm:grid-cols-4 sm:gap-y-0">
          {COUNTS.map((count, index) => (
            <div
              key={count.label}
              className={
                index === 0
                  ? "sm:pr-6"
                  : "sm:border-l sm:border-border sm:pl-6 sm:pr-6 sm:last:pr-0"
              }
            >
              <dd className="font-mono text-2xl font-medium tracking-tight">{count.value}</dd>
              <dt className="mt-1 text-[13px] text-muted-foreground">{count.label}</dt>
            </div>
          ))}
        </dl>
      </div>
    </section>
  );
}

const WINDOW_NAV = [
  { icon: LayoutDashboard, label: "Dashboard", active: true },
  { icon: ListChecks, label: "Tweaks" },
  { icon: Brain, label: "Autopilot" },
  { icon: SlidersHorizontal, label: "Profiles" },
  { icon: ShieldCheck, label: "Safety" },
];

const READINGS = [
  ["cpu", "25/25"],
  ["mem", "20/20"],
  ["disk", "10/10"],
];

const RECENT = [
  { name: "Disable background apps", risk: "safe" },
  { name: "Ultimate Performance plan", risk: "safe" },
  { name: "Disable SysMain", risk: "moderate" },
];

function AppWindow() {
  return (
    <figure>
      <div
        aria-hidden="true"
        className="overflow-hidden rounded-lg border border-border bg-card shadow-[0_28px_70px_-30px_oklch(0_0_0/0.95)]"
      >
        <div className="flex items-center gap-2 border-b border-border bg-background/50 px-3 py-2">
          <img src={logo.url} alt="" className="h-4 w-4 object-contain" />
          <span className="text-[11px] font-medium text-foreground/85">SoftBit Optimizer</span>
          <span className="font-mono text-[10px] text-muted-foreground">1.2.0 beta</span>
          <div className="ml-auto flex items-center gap-3 text-muted-foreground">
            <Minus className="h-3 w-3" />
            <Square className="h-2.5 w-2.5" />
            <X className="h-3 w-3" />
          </div>
        </div>

        <div className="grid grid-cols-[6.75rem_1fr]">
          <div className="space-y-0.5 border-r border-border bg-background/40 p-1.5">
            {WINDOW_NAV.map(({ icon: Icon, label, active }) => (
              <span
                key={label}
                className={
                  active
                    ? "flex items-center gap-2 rounded-sm bg-accent px-1.5 py-1.5 text-[10px] text-foreground"
                    : "flex items-center gap-2 rounded-sm px-1.5 py-1.5 text-[10px] text-muted-foreground"
                }
              >
                <Icon className="h-3 w-3 shrink-0" />
                <span className="truncate">{label}</span>
              </span>
            ))}
          </div>

          <div className="space-y-2.5 p-3">
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="text-[10px] text-muted-foreground">System health</p>
                <p className="font-mono text-2xl leading-tight">
                  80<span className="text-xs text-muted-foreground">/100</span>
                </p>
              </div>
              <span className="inline-flex items-center gap-1 rounded-sm border border-success/30 bg-success/10 px-1.5 py-0.5 text-[10px] text-success">
                <ShieldCheck className="h-2.5 w-2.5" /> backup ok
              </span>
            </div>

            <div className="h-1.5 overflow-hidden rounded-full bg-secondary">
              <div className="h-full w-4/5 rounded-full bg-primary" />
            </div>

            <div className="grid grid-cols-3 gap-1.5 font-mono text-[10px]">
              {READINGS.map(([label, value]) => (
                <div
                  key={label}
                  className="flex items-center justify-between rounded-sm border border-border/70 px-1.5 py-1"
                >
                  <span className="text-muted-foreground">{label}</span>
                  <span>{value}</span>
                </div>
              ))}
            </div>

            <div>
              <p className="mb-1 text-[10px] text-muted-foreground">Recent changes</p>
              <div className="space-y-1">
                {RECENT.map((row) => (
                  <div
                    key={row.name}
                    className="flex items-center gap-1.5 rounded-sm border border-border/70 px-1.5 py-1"
                  >
                    <Check className="h-2.5 w-2.5 shrink-0 text-success" />
                    <span className="truncate text-[10px]">{row.name}</span>
                    <span
                      className={
                        row.risk === "safe"
                          ? "ml-auto font-mono text-[9px] text-success"
                          : "ml-auto font-mono text-[9px] text-warning"
                      }
                    >
                      {row.risk}
                    </span>
                    <Undo2 className="h-2.5 w-2.5 shrink-0 text-muted-foreground" />
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>

        <div className="flex items-center justify-between border-t border-border bg-background/40 px-3 py-1.5 font-mono text-[10px] text-muted-foreground">
          <span>backup saved · 2 min ago</span>
          <span>12 / 184 applied</span>
        </div>
      </div>
      <figcaption className="mt-3 font-mono text-[10px] text-muted-foreground">
        Dashboard — readings from the local machine, nothing uploaded
      </figcaption>
    </figure>
  );
}
