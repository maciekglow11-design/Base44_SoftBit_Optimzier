import { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  Ban,
  CheckCircle2,
  Power,
  RefreshCw,
  Rocket,
  Search,
  Server,
  Settings2,
} from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { cn } from "@/lib/utils";
import { getDesktop, type ServiceItem, type StartupItem } from "@/lib/desktop";
import { diagnoseStartup, summarizeStartup } from "@/lib/optimizer/startup-diagnostics";
import { EmptyState, Panel } from "./bits";

// ---------------------------------------------------------------------
// Startup apps
// ---------------------------------------------------------------------
function StartupApps() {
  const api = getDesktop();
  const [items, setItems] = useState<StartupItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [reviewOnly, setReviewOnly] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [pendingConfirm, setPendingConfirm] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!api) return;
    setLoading(true);
    const r = await api.listStartup();
    setLoading(false);
    if (Array.isArray(r)) {
      // items with .disabled suffix files are treated as disabled
      setItems(
        r.map((it) => ({
          ...it,
          disabled: it.filePath ? it.filePath.endsWith(".disabled") : false,
        })),
      );
      setError(null);
    } else {
      setError(r.error ?? "Failed to list startup items");
    }
  }, [api]);

  useEffect(() => {
    load();
  }, [load]);

  const summary = useMemo(() => summarizeStartup(items), [items]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return items.filter((i) => {
      if (reviewOnly && diagnoseStartup(i).verdict !== "review") return false;
      if (!q) return true;
      return (
        i.name.toLowerCase().includes(q) ||
        i.command.toLowerCase().includes(q) ||
        i.location.toLowerCase().includes(q)
      );
    });
  }, [items, query, reviewOnly]);

  const toggle = async (item: StartupItem) => {
    if (!api) return;
    setBusy(item.name + item.location);
    const res = item.disabled ? await api.enableStartup(item) : await api.disableStartup(item);
    setBusy(null);
    setPendingConfirm(null);
    if (res.ok) load();
    else setError(res.error ?? "Operation failed");
  };

  if (!api) return null;

  return (
    <Panel
      title="Startup Applications"
      subtitle="Real entries from registry Run keys, RunOnce and Startup folders — changes are reversible"
      icon={<Rocket className="h-4 w-4" />}
      action={
        <Button
          variant="outline"
          size="sm"
          className="h-8 gap-1.5 text-xs"
          onClick={load}
          disabled={loading}
        >
          <RefreshCw className={cn("h-3.5 w-3.5", loading && "animate-spin")} />
          Refresh
        </Button>
      }
    >
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <Badge variant="secondary" className="font-normal">
          {summary.enabled} enabled at boot
        </Badge>
        <Badge
          variant="outline"
          className={cn(
            "font-normal",
            summary.review > 0
              ? "border-warning/30 bg-warning/10 text-warning"
              : "border-border text-muted-foreground",
          )}
        >
          {summary.review} worth reviewing
        </Badge>
        <Badge variant="outline" className="border-border font-normal text-muted-foreground">
          {summary.keep} best left alone
        </Badge>
        <Button
          variant={reviewOnly ? "secondary" : "ghost"}
          size="sm"
          className="h-7 text-[11px]"
          onClick={() => setReviewOnly((v) => !v)}
          disabled={summary.review === 0}
        >
          {reviewOnly ? "Show all entries" : "Only worth reviewing"}
        </Button>
      </div>

      <div className="relative mb-3">
        <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Filter startup items…"
          className="pl-9"
        />
      </div>

      {error && (
        <div className="mb-3 flex items-center gap-2 rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-300">
          <AlertTriangle className="h-4 w-4" /> {error}
        </div>
      )}

      <div className="max-h-[480px] overflow-auto rounded-lg border border-border">
        <Table>
          <TableHeader className="sticky top-0 bg-card">
            <TableRow>
              <TableHead>Name</TableHead>
              <TableHead>Command</TableHead>
              <TableHead className="hidden md:table-cell">Location</TableHead>
              <TableHead className="w-28 text-right">Status</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filtered.map((item) => {
              const key = item.name + item.location;
              const diagnosis = diagnoseStartup(item);
              return (
                <TableRow key={key} className={cn(item.disabled && "opacity-50")}>
                  <TableCell className="text-xs font-medium">
                    <div className="flex items-center gap-1.5">
                      <span>{item.name}</span>
                      {!item.disabled && diagnosis.verdict === "review" && (
                        <Badge
                          variant="outline"
                          className="border-warning/30 bg-warning/10 px-1.5 py-0 text-[9px] font-normal text-warning"
                          title={diagnosis.reason}
                        >
                          Review
                        </Badge>
                      )}
                      {!item.disabled && diagnosis.verdict === "keep" && (
                        <Badge
                          variant="outline"
                          className="border-border px-1.5 py-0 text-[9px] font-normal text-muted-foreground"
                          title={diagnosis.reason}
                        >
                          Keep
                        </Badge>
                      )}
                    </div>
                  </TableCell>
                  <TableCell
                    className="max-w-[300px] truncate font-mono text-[10px] text-muted-foreground"
                    title={item.command}
                  >
                    {item.command}
                  </TableCell>
                  <TableCell className="hidden text-[11px] text-muted-foreground md:table-cell">
                    {item.location}
                  </TableCell>
                  <TableCell className="text-right">
                    {item.disabled ? (
                      <Button
                        size="sm"
                        variant="outline"
                        className="h-7 gap-1 px-2 text-[11px]"
                        onClick={() => toggle(item)}
                        disabled={busy === key}
                      >
                        <Power className="h-3 w-3" /> Enable
                      </Button>
                    ) : pendingConfirm === key ? (
                      <div className="flex justify-end gap-1">
                        <Button
                          size="sm"
                          variant="destructive"
                          className="h-7 px-2 text-[10px]"
                          onClick={() => toggle(item)}
                          disabled={busy === key}
                        >
                          {busy === key ? "…" : "Confirm"}
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          className="h-7 px-2 text-[10px]"
                          onClick={() => setPendingConfirm(null)}
                        >
                          ✕
                        </Button>
                      </div>
                    ) : (
                      <Button
                        size="sm"
                        variant="ghost"
                        className="h-7 gap-1 px-2 text-[11px] text-muted-foreground hover:text-destructive"
                        onClick={() => setPendingConfirm(key)}
                      >
                        <Ban className="h-3 w-3" /> Disable
                      </Button>
                    )}
                  </TableCell>
                </TableRow>
              );
            })}
            {filtered.length === 0 && (
              <TableRow>
                <TableCell colSpan={4} className="py-8 text-center text-xs text-muted-foreground">
                  No startup items found.
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </div>
      <p className="mt-2 text-[11px] text-muted-foreground">
        Disabling removes the entry after backing it up — you can re-enable anytime. Machine-wide
        (HKLM) entries need admin rights and will fail from a non-elevated app. The Review/Keep
        badges are name-based guesses, not measurements — check what an entry belongs to before
        touching it.
      </p>
    </Panel>
  );
}

// ---------------------------------------------------------------------
// Services
// ---------------------------------------------------------------------
const SERVICE_ACTIONS = [
  { label: "Automatic", startType: "Automatic", verb: "Start" },
  { label: "Manual", startType: "Manual", verb: "" },
  { label: "Disabled", startType: "Disabled", verb: "Stop" },
] as const;

function ServicesPanel() {
  const api = getDesktop();
  const [services, setServices] = useState<ServiceItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<"all" | "auto" | "manual" | "disabled" | "running">("all");
  const [busy, setBusy] = useState<string | null>(null);
  const [confirm, setConfirm] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!api) return;
    setLoading(true);
    const r = await api.listServices();
    setLoading(false);
    if (Array.isArray(r)) {
      setServices(r);
      setError(null);
    } else {
      setError(r.error ?? "Failed to list services");
    }
  }, [api]);

  useEffect(() => {
    load();
  }, [load]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return services.filter((s) => {
      if (filter === "auto" && s.StartType !== "Automatic") return false;
      if (filter === "manual" && s.StartType !== "Manual") return false;
      if (filter === "disabled" && s.StartType !== "Disabled") return false;
      if (filter === "running" && s.Status !== "Running") return false;
      if (!q) return true;
      return s.Name.toLowerCase().includes(q) || s.DisplayName.toLowerCase().includes(q);
    });
  }, [services, query, filter]);

  const applyAction = async (svc: ServiceItem, action: (typeof SERVICE_ACTIONS)[number]) => {
    if (!api) return;
    const safe = svc.Name.replace(/'/g, "''");
    const lines = [
      `Set-Service -Name '${safe}' -StartupType ${action.startType} -ErrorAction Stop`,
    ];
    if (action.verb === "Stop")
      lines.unshift(`Stop-Service -Name '${safe}' -Force -ErrorAction SilentlyContinue`);
    if (action.verb === "Start")
      lines.push(`Start-Service -Name '${safe}' -ErrorAction SilentlyContinue`);
    setBusy(svc.Name);
    setConfirm(null);
    // Service changes need admin — run elevated (UAC window)
    await api.runScript({ script: lines.join("\n"), admin: true });
    setBusy(null);
    // give the elevated process a moment, then refresh
    setTimeout(load, 4000);
  };

  if (!api) return null;

  return (
    <Panel
      title="Windows Services"
      subtitle="Auto-start services — changes open an elevated PowerShell window (UAC)"
      icon={<Server className="h-4 w-4" />}
      action={
        <Button
          variant="outline"
          size="sm"
          className="h-8 gap-1.5 text-xs"
          onClick={load}
          disabled={loading}
        >
          <RefreshCw className={cn("h-3.5 w-3.5", loading && "animate-spin")} />
          Refresh
        </Button>
      }
    >
      <div className="mb-3 flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Filter services…"
            className="pl-9"
          />
        </div>
        <div className="flex flex-wrap gap-1.5">
          {(["all", "auto", "running", "manual", "disabled"] as const).map((f) => (
            <Button
              key={f}
              variant={filter === f ? "secondary" : "ghost"}
              size="sm"
              className="h-7 text-[11px] capitalize"
              onClick={() => setFilter(f)}
            >
              {f === "auto" ? "Automatic" : f}
            </Button>
          ))}
        </div>
      </div>

      {error && (
        <div className="mb-3 flex items-center gap-2 rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-300">
          <AlertTriangle className="h-4 w-4" /> {error}
        </div>
      )}

      <div className="max-h-[480px] overflow-auto rounded-lg border border-border">
        <Table>
          <TableHeader className="sticky top-0 bg-card">
            <TableRow>
              <TableHead>Name</TableHead>
              <TableHead className="hidden md:table-cell">Display name</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Startup</TableHead>
              <TableHead className="w-56 text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filtered.slice(0, 300).map((s) => (
              <TableRow key={s.Name} className="text-xs">
                <TableCell className="font-mono">{s.Name}</TableCell>
                <TableCell
                  className="hidden max-w-[220px] truncate md:table-cell"
                  title={s.DisplayName}
                >
                  {s.DisplayName}
                </TableCell>
                <TableCell>
                  <Badge
                    variant="outline"
                    className={cn(
                      "font-normal",
                      s.Status === "Running"
                        ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-400"
                        : "border-border text-muted-foreground",
                    )}
                  >
                    {s.Status}
                  </Badge>
                </TableCell>
                <TableCell className="text-muted-foreground">{s.StartType}</TableCell>
                <TableCell className="text-right">
                  <div className="flex justify-end gap-1">
                    {SERVICE_ACTIONS.map((a) => {
                      const active = s.StartType === a.startType;
                      return (
                        <Button
                          key={a.label}
                          size="sm"
                          variant={active ? "secondary" : "ghost"}
                          className="h-6 px-1.5 text-[10px]"
                          disabled={active || busy === s.Name || s.CanStop === false}
                          onClick={() =>
                            confirm === s.Name + a.label
                              ? applyAction(s, a)
                              : setConfirm(s.Name + a.label)
                          }
                        >
                          {confirm === s.Name + a.label ? "Sure?" : a.label}
                        </Button>
                      );
                    })}
                  </div>
                </TableCell>
              </TableRow>
            ))}
            {filtered.length === 0 && (
              <TableRow>
                <TableCell colSpan={5} className="py-8 text-center text-xs text-muted-foreground">
                  No services match.
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </div>
      <p className="mt-2 text-[11px] text-muted-foreground">
        Service changes require admin rights — each action opens an elevated PowerShell window after
        a UAC prompt. Disabling critical services can break Windows; use the tweak library's curated
        service tweaks instead when possible.
      </p>
    </Panel>
  );
}

// ---------------------------------------------------------------------

export function StartupView() {
  const api = getDesktop();
  if (!api) {
    return (
      <Panel
        title="Startup & Services"
        subtitle="Desktop app required"
        icon={<Rocket className="h-4 w-4" />}
      >
        <EmptyState
          icon={<Settings2 className="h-8 w-8" />}
          title="Browser mode"
          hint="Real startup/service management needs the desktop app. Run `npm run desktop`."
        />
      </Panel>
    );
  }
  return (
    <Tabs defaultValue="startup" className="grid gap-5">
      <TabsList className="w-fit">
        <TabsTrigger value="startup" className="gap-1.5">
          <Rocket className="h-3.5 w-3.5" /> Startup apps
        </TabsTrigger>
        <TabsTrigger value="services" className="gap-1.5">
          <Server className="h-3.5 w-3.5" /> Services
        </TabsTrigger>
      </TabsList>
      <TabsContent value="startup">
        <StartupApps />
      </TabsContent>
      <TabsContent value="services">
        <ServicesPanel />
        <p className="mt-2 flex items-center gap-1.5 text-[11px] text-muted-foreground">
          <CheckCircle2 className="h-3 w-3" />
          Tip: for safe, curated service tweaks use the Tweaks tab — those are tested and
          reversible.
        </p>
      </TabsContent>
    </Tabs>
  );
}
