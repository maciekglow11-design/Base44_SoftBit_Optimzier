import { Link } from "@tanstack/react-router";
import {
  ArrowRight,
  Brain,
  Check,
  Download,
  Gauge,
  Gamepad2,
  ListChecks,
  ShieldCheck,
  SlidersHorizontal,
  Wifi,
  Zap,
} from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

const STATS = [
  { value: "184", label: "tweaki w bibliotece" },
  { value: "11", label: "profili gier" },
  { value: "3 dni", label: "pracy bez internetu" },
  { value: "1 klik", label: "żeby cofnąć zmianę" },
];

export function Hero() {
  return (
    <section className="relative overflow-hidden border-b border-border/60">
      <div className="site-grid absolute inset-0" />
      <div className="pointer-events-none absolute -top-48 left-1/2 h-96 w-[46rem] -translate-x-1/2 rounded-full bg-primary/15 blur-3xl" />
      <div className="relative mx-auto max-w-6xl px-5 pb-14 pt-12 sm:pb-20 sm:pt-20">
        <div className="grid items-center gap-12 lg:grid-cols-[1.02fr_0.98fr]">
          <div>
            <Badge
              variant="outline"
              className="gap-1.5 border-warning/30 bg-warning/10 text-warning"
            >
              <Zap className="h-3 w-3" />
              Zamknięta beta · wersja 1.2.0
            </Badge>
            <h1 className="mt-5 text-balance text-4xl font-semibold leading-[1.08] tracking-tight sm:text-5xl">
              Windows, który działa <span className="text-primary">tak, jak powinien.</span>
            </h1>
            <p className="mt-5 max-w-xl text-base leading-relaxed text-muted-foreground sm:text-lg">
              SoftBit Optimizer pokazuje, co naprawdę obciąża Twój komputer, dobiera zmiany do
              Twojego sprzętu i pozwala każdą z nich cofnąć. Bez obietnic bez pokrycia — tylko
              odczyty, kopie zapasowe i pełny dziennik.
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-3">
              <Button asChild size="lg">
                <Link to="/pobierz">
                  <Download /> Pobierz instalator
                </Link>
              </Button>
              <Button asChild size="lg" variant="outline">
                <Link to="/aplikacja">
                  Otwórz aplikację <ArrowRight />
                </Link>
              </Button>
            </div>
            <p className="mt-4 text-xs text-muted-foreground">
              Windows 10 / 11 · 64-bit · 139 MB · instalator bety bez podpisu wydawcy
            </p>
          </div>
          <AppPreview />
        </div>
        <dl className="mt-14 grid grid-cols-2 gap-6 border-t border-border/60 pt-8 sm:grid-cols-4">
          {STATS.map((stat) => (
            <div key={stat.label}>
              <dt className="text-xs text-muted-foreground">{stat.label}</dt>
              <dd className="mt-1 text-2xl font-semibold tracking-tight">{stat.value}</dd>
            </div>
          ))}
        </dl>
      </div>
    </section>
  );
}

const PREVIEW_NAV = [
  { icon: ListChecks, active: false },
  { icon: Gauge, active: true },
  { icon: Brain, active: false },
  { icon: SlidersHorizontal, active: false },
  { icon: Gamepad2, active: false },
];

const PREVIEW_ROWS = [
  { name: "Timer resolution", risk: "Bezpieczny", on: true },
  { name: "DNS Cloudflare", risk: "Bezpieczny", on: true },
  { name: "Game Mode", risk: "Umiarkowany", on: false },
];

function AppPreview() {
  return (
    <div className="relative" aria-hidden="true">
      <div className="absolute -inset-6 rounded-[2rem] bg-primary/10 blur-2xl" />
      <div className="relative overflow-hidden rounded-xl border border-border bg-card shadow-2xl shadow-black/40">
        <div className="flex items-center gap-2 border-b border-border bg-background/60 px-4 py-2.5">
          <span className="h-2.5 w-2.5 rounded-full bg-destructive/70" />
          <span className="h-2.5 w-2.5 rounded-full bg-warning/70" />
          <span className="h-2.5 w-2.5 rounded-full bg-success/70" />
          <span className="ml-2 text-[11px] text-muted-foreground">SoftBit Optimizer</span>
          <span className="ml-auto rounded border border-warning/30 bg-warning/10 px-1.5 py-0.5 text-[10px] text-warning">
            1.2.0 beta
          </span>
        </div>
        <div className="grid grid-cols-[2.75rem_1fr]">
          <div className="flex flex-col items-center gap-3 border-r border-border bg-background/40 py-4">
            {PREVIEW_NAV.map(({ icon: Icon, active }, index) => (
              <span
                key={index}
                className={
                  active
                    ? "flex h-7 w-7 items-center justify-center rounded-md bg-primary/15 text-primary"
                    : "flex h-7 w-7 items-center justify-center rounded-md text-muted-foreground"
                }
              >
                <Icon className="h-3.5 w-3.5" />
              </span>
            ))}
          </div>
          <div className="space-y-3 p-4">
            <div className="flex items-center justify-between gap-2">
              <div>
                <p className="text-[10px] uppercase tracking-[0.16em] text-muted-foreground">
                  Dashboard
                </p>
                <p className="text-sm font-semibold">Stan systemu</p>
              </div>
              <span className="inline-flex items-center gap-1 rounded-md border border-success/30 bg-success/10 px-2 py-1 text-[10px] font-medium text-success">
                <ShieldCheck className="h-3 w-3" /> Kopia zapisana
              </span>
            </div>
            <div className="rounded-lg border border-border bg-background/40 p-3">
              <div className="flex items-end justify-between">
                <div>
                  <p className="text-[11px] text-muted-foreground">Wynik zdrowia</p>
                  <p className="text-3xl font-semibold text-success">
                    80<span className="text-sm font-normal text-muted-foreground">/100</span>
                  </p>
                </div>
                <span className="text-[11px] text-muted-foreground">Dobry</span>
              </div>
              <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-secondary">
                <div className="h-full w-4/5 rounded-full bg-primary" />
              </div>
              <div className="mt-3 grid grid-cols-3 gap-2 text-[10px] text-muted-foreground">
                {[
                  ["CPU", "25/25"],
                  ["RAM", "20/20"],
                  ["Dysk", "10/10"],
                ].map(([label, value]) => (
                  <div key={label} className="rounded border border-border/70 px-2 py-1">
                    <span>{label}</span>
                    <span className="ml-1 font-medium text-success">{value}</span>
                  </div>
                ))}
              </div>
            </div>
            <div className="space-y-1.5">
              {PREVIEW_ROWS.map((row) => (
                <div
                  key={row.name}
                  className="flex items-center gap-2 rounded-md border border-border/70 bg-background/30 px-2.5 py-2"
                >
                  <span
                    className={
                      row.on
                        ? "flex h-4 w-4 items-center justify-center rounded-sm bg-primary text-primary-foreground"
                        : "h-4 w-4 rounded-sm border border-border"
                    }
                  >
                    {row.on && <Check className="h-3 w-3" />}
                  </span>
                  <span className="text-[11px]">{row.name}</span>
                  <span className="ml-auto text-[10px] text-muted-foreground">{row.risk}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
      <div className="absolute -right-3 -top-4 hidden items-center gap-1.5 rounded-lg border border-border bg-card px-2.5 py-1.5 text-[11px] shadow-lg sm:flex">
        <Brain className="h-3.5 w-3.5 text-primary" /> Autopilot gotowy
      </div>
      <div className="absolute -bottom-4 -left-3 hidden items-center gap-1.5 rounded-lg border border-border bg-card px-2.5 py-1.5 text-[11px] shadow-lg sm:flex">
        <Wifi className="h-3.5 w-3.5 text-success" /> 12 tweaków dobranych do sprzętu
      </div>
    </div>
  );
}
