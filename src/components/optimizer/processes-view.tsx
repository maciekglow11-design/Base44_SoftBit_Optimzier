import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Activity,
  AlertTriangle,
  ArrowDownWideNarrow,
  Cpu,
  MemoryStick,
  RefreshCw,
  Search,
  Skull,
  X,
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
import { cn } from "@/lib/utils";
import { getDesktop, type DesktopProcess } from "@/lib/desktop";
import { EmptyState, Panel } from "./bits";

type SortKey = "mem" | "cpu" | "name";

export function ProcessesView() {
  const api = getDesktop();
  const [procs, setProcs] = useState<DesktopProcess[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState<SortKey>("mem");
  const [killing, setKilling] = useState<number | null>(null);
  const [confirmKill, setConfirmKill] = useState<number | null>(null);

  const load = useCallback(async () => {
    if (!api) return;
    setLoading(true);
    const r = await api.listProcesses();
    setLoading(false);
    if (Array.isArray(r)) {
      setProcs(r);
      setError(null);
    } else {
      setError(r.error ?? "Failed to list processes");
    }
  }, [api]);

  useEffect(() => {
    load();
  }, [load]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = q
      ? procs.filter(
          (p) =>
            p.ProcessName.toLowerCase().includes(q) ||
            (p.Path ?? "").toLowerCase().includes(q) ||
            (p.Company ?? "").toLowerCase().includes(q),
        )
      : procs;
    const sorted = [...list];
    if (sort === "mem") sorted.sort((a, b) => b.MemMB - a.MemMB);
    else if (sort === "cpu") sorted.sort((a, b) => (b.CpuS ?? 0) - (a.CpuS ?? 0));
    else sorted.sort((a, b) => a.ProcessName.localeCompare(b.ProcessName));
    return sorted;
  }, [procs, query, sort]);

  const totalMem = filtered.reduce((s, p) => s + p.MemMB, 0);

  const kill = async (pid: number) => {
    if (!api) return;
    setKilling(pid);
    const res = await api.killProcess(pid);
    setKilling(null);
    setConfirmKill(null);
    if (res.ok) load();
    else setError(res.error ?? "Kill failed (may need admin)");
  };

  if (!api) {
    return (
      <Panel
        title="Processes"
        subtitle="Desktop app required"
        icon={<Activity className="h-4 w-4" />}
      >
        <EmptyState
          icon={<Skull className="h-8 w-8" />}
          title="Browser mode"
          hint="The process manager needs the desktop app. Run `npm run desktop` — it opens this same UI inside Electron with real system access."
        />
      </Panel>
    );
  }

  return (
    <div className="grid gap-5">
      <Panel
        title="Running Processes"
        subtitle={`${filtered.length} shown · ${totalMem.toFixed(0)} MB combined (top 250 by memory)`}
        icon={<Activity className="h-4 w-4" />}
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
              placeholder="Filter by name, path or company…"
              className="pl-9"
            />
          </div>
          <div className="flex items-center gap-1.5">
            <ArrowDownWideNarrow className="h-4 w-4 text-muted-foreground" />
            {(["mem", "cpu", "name"] as SortKey[]).map((k) => (
              <Button
                key={k}
                variant={sort === k ? "secondary" : "ghost"}
                size="sm"
                className="h-8 text-xs capitalize"
                onClick={() => setSort(k)}
              >
                {k === "mem" ? (
                  <MemoryStick className="mr-1 h-3 w-3" />
                ) : k === "cpu" ? (
                  <Cpu className="mr-1 h-3 w-3" />
                ) : null}
                {k}
              </Button>
            ))}
          </div>
        </div>

        {error && (
          <div className="mb-3 flex items-center gap-2 rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-300">
            <AlertTriangle className="h-4 w-4" /> {error}
          </div>
        )}

        <div className="max-h-[560px] overflow-auto rounded-lg border border-border">
          <Table>
            <TableHeader className="sticky top-0 bg-card">
              <TableRow>
                <TableHead className="w-20">PID</TableHead>
                <TableHead>Process</TableHead>
                <TableHead className="text-right">Memory</TableHead>
                <TableHead className="text-right">CPU time</TableHead>
                <TableHead className="hidden lg:table-cell">Path</TableHead>
                <TableHead className="w-24 text-right">Action</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filtered.slice(0, 200).map((p) => (
                <TableRow key={p.Id} className="text-xs">
                  <TableCell className="font-mono text-muted-foreground">{p.Id}</TableCell>
                  <TableCell>
                    <div className="font-medium">{p.ProcessName}</div>
                    {p.Company && (
                      <div className="text-[10px] text-muted-foreground">{p.Company}</div>
                    )}
                  </TableCell>
                  <TableCell className="text-right font-mono tabular-nums">
                    <span
                      className={cn(
                        p.MemMB > 2000 ? "text-rose-400" : p.MemMB > 500 ? "text-amber-400" : "",
                      )}
                    >
                      {p.MemMB >= 1024 ? `${(p.MemMB / 1024).toFixed(1)} GB` : `${p.MemMB} MB`}
                    </span>
                  </TableCell>
                  <TableCell className="text-right font-mono tabular-nums text-muted-foreground">
                    {p.CpuS != null ? `${p.CpuS}s` : "—"}
                  </TableCell>
                  <TableCell
                    className="hidden max-w-[280px] truncate font-mono text-[10px] text-muted-foreground lg:table-cell"
                    title={p.Path ?? ""}
                  >
                    {p.Path ?? "—"}
                  </TableCell>
                  <TableCell className="text-right">
                    {confirmKill === p.Id ? (
                      <div className="flex justify-end gap-1">
                        <Button
                          size="sm"
                          variant="destructive"
                          className="h-6 px-2 text-[10px]"
                          onClick={() => kill(p.Id)}
                          disabled={killing === p.Id}
                        >
                          {killing === p.Id ? "…" : "Yes"}
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          className="h-6 px-2 text-[10px]"
                          onClick={() => setConfirmKill(null)}
                        >
                          <X className="h-3 w-3" />
                        </Button>
                      </div>
                    ) : (
                      <Button
                        size="sm"
                        variant="ghost"
                        className="h-6 px-2 text-[10px] text-muted-foreground hover:text-destructive"
                        onClick={() => setConfirmKill(p.Id)}
                        disabled={killing === p.Id || p.ProcessName.toLowerCase() === "system"}
                      >
                        Kill
                      </Button>
                    )}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
        <p className="mt-2 text-[11px] text-muted-foreground">
          Killing system-critical processes can crash apps or Windows. Admin rights may be required
          for elevated processes — those kills will fail silently from a non-admin app.
        </p>
      </Panel>
    </div>
  );
}
