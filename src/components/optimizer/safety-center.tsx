import { useEffect, useRef, useState } from "react";
import {
  Activity,
  ArrowDownToLine,
  CheckCircle2,
  FileClock,
  FolderOpen,
  Gamepad2,
  Loader2,
  Plus,
  RefreshCw,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  Upload,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/checkbox";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  getDesktop,
  type GameProfile,
  type ProfileStatus,
  type RecoveryStatus,
  type UpdateStatus,
} from "@/lib/desktop";
import { TWEAKS } from "@/lib/optimizer/tweaks";
import { antiCheatWarning, type ScanResult } from "@/lib/optimizer/tweak-state";
import { compareCaptures, parseFrameCapture, type FrameMetrics } from "@/lib/optimizer/presentmon";
import { cn } from "@/lib/utils";

type ScanProps = {
  results: ScanResult[];
  scanning: boolean;
  error: string | null;
  scannedAt: number | null;
  refresh: () => Promise<void>;
};
const STATUS = {
  applied: "Verified configured",
  "not-applied": "Not configured",
  unknown: "Not verified",
};
function Notice({ children }: { children: React.ReactNode }) {
  return (
    <div className="safety-notice">
      <ShieldAlert className="h-4 w-4 shrink-0" />
      <p>{children}</p>
    </div>
  );
}

export function SafetyCenter({ scan }: { scan: ScanProps }) {
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="mb-2 flex items-center gap-2 text-xs font-medium text-warning">
            <ShieldCheck className="h-4 w-4" /> CLOSED BETA
          </div>
          <h2 className="text-2xl font-semibold">Safety & verification</h2>
          <p className="mt-2 text-sm text-muted-foreground">
            Actual Windows settings. Measured results. Recoverable changes.
          </p>
        </div>
        <Button
          variant="outline"
          onClick={() => void getDesktop()?.openDiagnostics()}
          disabled={!getDesktop()}
        >
          <FolderOpen className="h-4 w-4" /> Diagnostics
        </Button>
      </div>
      <Notice>
        Not approved for public release. Windows 10/11 Home/Pro, NVIDIA/AMD/Intel and
        Vanguard/FACEIT/EAC compatibility remain unverified.
      </Notice>
      <Tabs defaultValue="scan">
        <TabsList className="safety-tabs">
          <TabsTrigger value="scan">
            <ShieldCheck className="h-4 w-4" /> System scan
          </TabsTrigger>
          <TabsTrigger value="measure">
            <Activity className="h-4 w-4" /> Before / after
          </TabsTrigger>
          <TabsTrigger value="profiles">
            <Gamepad2 className="h-4 w-4" /> Game profiles
          </TabsTrigger>
          <TabsTrigger value="recovery">
            <RotateCcw className="h-4 w-4" /> Recovery
          </TabsTrigger>
          <TabsTrigger value="release">
            <FileClock className="h-4 w-4" /> Release & terms
          </TabsTrigger>
        </TabsList>
        <TabsContent value="scan">
          <ScanView scan={scan} />
        </TabsContent>
        <TabsContent value="measure">
          <MeasurementView />
        </TabsContent>
        <TabsContent value="profiles">
          <ProfilesView />
        </TabsContent>
        <TabsContent value="recovery">
          <RecoveryView />
        </TabsContent>
        <TabsContent value="release">
          <ReleaseView />
        </TabsContent>
      </Tabs>
    </div>
  );
}
function ScanView({ scan }: { scan: ScanProps }) {
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState("all");
  const byId = new Map(scan.results.map((row) => [row.id, row]));
  const counts = {
    applied: scan.results.filter((row) => row.state === "applied").length,
    other: scan.results.filter((row) => row.state === "not-applied").length,
    unknown: TWEAKS.length - scan.results.filter((row) => row.state !== "unknown").length,
  };
  const rows = TWEAKS.filter(
    (t) =>
      t.title.toLowerCase().includes(query.toLowerCase()) &&
      (filter === "all" || (byId.get(t.id)?.state ?? "unknown") === filter),
  );
  return (
    <div className="space-y-5 pt-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-lg font-semibold">Read-only system scan</h3>
          <p className="mt-1 text-xs text-muted-foreground">
            {scan.scannedAt
              ? `Last checked: ${new Date(scan.scannedAt).toLocaleString()}`
              : "No Windows scan available"}
          </p>
        </div>
        <Button onClick={() => void scan.refresh()} disabled={scan.scanning || !getDesktop()}>
          {scan.scanning ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <RefreshCw className="h-4 w-4" />
          )}
          {scan.scanning ? "Scanning…" : "Scan Windows"}
        </Button>
      </div>
      {!getDesktop() && (
        <Notice>
          Browser preview cannot read Windows registry or services. No setting is marked as applied.
        </Notice>
      )}
      {scan.error && (
        <p role="alert" className="text-sm text-destructive">
          {scan.error}
        </p>
      )}
      <div className="safety-metrics">
        <Metric label="Verified configured" value={String(counts.applied)} />
        <Metric label="Not configured" value={String(counts.other)} />
        <Metric label="Not verified" value={String(counts.unknown)} />
      </div>
      <div className="flex flex-wrap gap-3">
        <Input
          aria-label="Search scan settings"
          placeholder="Search settings…"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          className="min-w-48 flex-1"
        />
        <Select value={filter} onValueChange={setFilter}>
          <SelectTrigger className="w-48" aria-label="Filter scan status">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All states</SelectItem>
            <SelectItem value="applied">Verified configured</SelectItem>
            <SelectItem value="not-applied">Not configured</SelectItem>
            <SelectItem value="unknown">Not verified</SelectItem>
          </SelectContent>
        </Select>
      </div>
      <div className="divide-y divide-border border-y border-border">
        {rows.map((t) => {
          const row = byId.get(t.id);
          const state = row?.state ?? "unknown";
          return (
            <div key={t.id} className="scan-row">
              <div className="min-w-0">
                <p className="text-sm font-medium">{t.title}</p>
                <p className="mt-1 text-xs text-muted-foreground">
                  {row?.detail ?? "A Windows scan is required."}
                </p>
                {antiCheatWarning(t.id) && (
                  <p className="mt-2 text-xs text-warning">{antiCheatWarning(t.id)}</p>
                )}
              </div>
              <span
                className={cn(
                  "scan-state",
                  state === "applied" && "text-success",
                  state === "not-applied" && "text-warning",
                )}
              >
                {state === "applied" && <CheckCircle2 className="h-3.5 w-3.5" />}
                {STATUS[state]}
              </span>
            </div>
          );
        })}
      </div>
      {rows.length === 0 && (
        <p className="py-8 text-center text-sm text-muted-foreground">No matching settings.</p>
      )}
    </div>
  );
}
function Metric({ label, value }: { label: string; value: string }) {
  return (
    <div className="safety-metric">
      <span className="text-xs text-muted-foreground">{label}</span>
      <strong className="mt-2 block text-2xl font-semibold tabular-nums">{value}</strong>
    </div>
  );
}
function MeasurementView() {
  const [before, setBefore] = useState<FrameMetrics | null>(null),
    [after, setAfter] = useState<FrameMetrics | null>(null);
  const [phase, setPhase] = useState<"before" | "after">("before"),
    [error, setError] = useState("");
  const [pid, setPid] = useState(""),
    [seconds, setSeconds] = useState("30"),
    [busy, setBusy] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const setCapture = (m: FrameMetrics) => {
    if (phase === "before") setBefore(m);
    else setAfter(m);
    setError("");
  };
  const importCapture = async () => {
    const api = getDesktop();
    if (!api) {
      input.current?.click();
      return;
    }
    try {
      const r = await api.importPresentMon();
      if (r.metrics) setCapture(r.metrics);
      else if (r.error) setError(r.error);
    } catch (e) {
      setError(String(e));
    }
  };
  const capture = async () => {
    const api = getDesktop();
    if (!api) return;
    setBusy(true);
    setError("");
    try {
      const r = await api.capturePresentMon({ pid: Number(pid), seconds: Number(seconds) });
      if (r.metrics) setCapture(r.metrics);
      else if (r.error) setError(r.error);
    } catch (e) {
      setError(String(e));
    } finally {
      setBusy(false);
    }
  };
  const delta = before && after ? compareCaptures(before, after) : null;
  const exportReport = () => {
    const blob = new Blob(
      [
        JSON.stringify(
          {
            before,
            after,
            fpsDeltaPct: delta,
            recordedAt: new Date().toISOString(),
            disclaimer:
              "Observed results only; captures must use identical game, scene and settings.",
          },
          null,
          2,
        ),
      ],
      { type: "application/json" },
    );
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "SoftBit-Optimizer-measurement.json";
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  };
  return (
    <div className="space-y-5 pt-4">
      <h3 className="text-lg font-semibold">PresentMon measurements</h3>
      <Notice>
        CPU micro-benchmarks are not game FPS. Results below come only from recorded frames, not
        predicted gains.
      </Notice>
      <div className="flex flex-wrap items-center gap-3">
        <Select value={phase} onValueChange={(v) => setPhase(v === "after" ? "after" : "before")}>
          <SelectTrigger className="w-44" aria-label="Capture phase">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="before">Before changes</SelectItem>
            <SelectItem value="after">After changes</SelectItem>
          </SelectContent>
        </Select>
        <Button variant="outline" onClick={() => void importCapture()} disabled={busy}>
          <Upload className="h-4 w-4" /> Import CSV
        </Button>
        <Button variant="outline" disabled={!before || !after} onClick={exportReport}>
          <ArrowDownToLine className="h-4 w-4" /> Export report
        </Button>
      </div>
      <input
        ref={input}
        type="file"
        accept=".csv"
        className="hidden"
        aria-label="PresentMon CSV"
        onChange={async (e) => {
          const f = e.target.files?.[0];
          if (!f) return;
          try {
            if (f.size > 50 * 1024 * 1024) throw new Error("Maximum capture size: 50 MB");
            setCapture(parseFrameCapture(await f.text()));
          } catch (err) {
            setError(err instanceof Error ? err.message : "Invalid capture");
          }
          e.target.value = "";
        }}
      />
      <div className="flex flex-wrap items-end gap-3">
        <label className="text-xs text-muted-foreground">
          Game process ID
          <Input
            type="number"
            min="1"
            aria-label="Game process ID"
            value={pid}
            onChange={(e) => setPid(e.target.value)}
            className="mt-2 w-40"
          />
        </label>
        <label className="text-xs text-muted-foreground">
          Capture seconds
          <Input
            type="number"
            min="10"
            max="120"
            aria-label="Capture seconds"
            value={seconds}
            onChange={(e) => setSeconds(e.target.value)}
            className="mt-2 w-40"
          />
        </label>
        <Button
          disabled={!getDesktop() || busy || !pid || Number(seconds) < 10 || Number(seconds) > 120}
          onClick={() => void capture()}
        >
          {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Activity className="h-4 w-4" />}
          {busy ? "Capturing…" : "Capture with PresentMon"}
        </Button>
      </div>
      <p className="text-xs text-muted-foreground">
        Same game, scene, resolution and settings required for comparison. Capture requires an
        official, Intel-signed PresentMon executable; CSV import is also available.
      </p>
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
      <div className="grid gap-6 md:grid-cols-2">
        {(
          [
            ["Before", before],
            ["After", after],
          ] as const
        ).map(([label, m]) => (
          <div key={label} className="capture-panel">
            <h4 className="font-semibold">{label}</h4>
            <p className="mt-1 text-xs text-muted-foreground">
              {m
                ? `${m.process} · ${m.frames} frames · ${m.durationSec.toFixed(1)} s`
                : "No capture recorded"}
            </p>
            <div className="mt-5 grid grid-cols-2 gap-5">
              <Metric label="Average FPS" value={m?.fps.toFixed(1) ?? "—"} />
              <Metric label="1% low FPS" value={m?.low1.toFixed(1) ?? "—"} />
              <Metric label="Average frame time" value={m ? `${m.frameMs.toFixed(2)} ms` : "—"} />
              <Metric label="P99 frame time" value={m ? `${m.p99Ms.toFixed(2)} ms` : "—"} />
            </div>
          </div>
        ))}
      </div>
      {before && after && (
        <p
          className={cn("text-sm font-medium", delta === null ? "text-warning" : "text-foreground")}
        >
          {delta === null
            ? "Different games/processes: comparison unavailable."
            : `Observed average FPS change: ${delta >= 0 ? "+" : ""}${delta.toFixed(1)}%. This is not a guaranteed optimization gain.`}
        </p>
      )}
    </div>
  );
}
function ProfilesView() {
  const [status, setStatus] = useState<ProfileStatus>({ rows: [], active: null, error: null });
  const [rows, setRows] = useState<GameProfile[]>([]),
    [exe, setExe] = useState(""),
    [profile, setProfile] = useState<GameProfile["profile"]>("gaming"),
    [message, setMessage] = useState(""),
    [busy, setBusy] = useState(false);
  useEffect(() => {
    const api = getDesktop();
    if (!api) return;
    let live = true;
    const refresh = async () => {
      try {
        const r = await api.gameProfiles();
        if (live) setStatus(r);
      } catch {
        // transient IPC failure; the next poll retries
      }
    };
    api.gameProfiles().then((r) => {
      if (live) {
        setStatus(r);
        setRows(r.rows);
      }
    });
    const timer = setInterval(() => void refresh(), 5000);
    return () => {
      live = false;
      clearInterval(timer);
    };
  }, []);
  const add = () => {
    if (!/^[\w .-]{1,120}\.exe$/i.test(exe.trim())) {
      setMessage("Enter an executable name ending in .exe.");
      return;
    }
    if (rows.some((r) => r.exe.toLowerCase() === exe.trim().toLowerCase())) {
      setMessage("This game already has a profile.");
      return;
    }
    setRows([...rows, { exe: exe.trim(), profile, enabled: false }]);
    setExe("");
    setMessage("");
  };
  const save = async () => {
    const api = getDesktop();
    if (!api) return;
    if (
      rows.some((r) => r.enabled) &&
      !window.confirm(
        "Enable automatic game profiles? SoftBit will change Game Mode, capture and background-app settings at your own risk, then restore their previous values when the game exits. Do not run another automatic optimizer simultaneously.",
      )
    )
      return;
    setBusy(true);
    try {
      const r = await api.saveGameProfiles(rows);
      if (r.ok) {
        setStatus(r);
        setMessage("Profiles saved.");
      } else setMessage(r.error ?? "Could not save profiles.");
    } catch (e) {
      setMessage(String(e));
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="space-y-5 pt-4">
      <h3 className="text-lg font-semibold">Per-game profiles</h3>
      <Notice>
        Automatic profiles use reversible user settings only. No IFEO, VBS, mitigations, power-plan
        or anti-cheat changes. Previous values are restored after exit; interrupted recovery retries
        on next launch.
      </Notice>
      <div className="flex flex-wrap gap-3">
        <Input
          value={exe}
          onChange={(e) => setExe(e.target.value)}
          aria-label="Game executable"
          placeholder="Game executable, e.g. cs2.exe"
          className="min-w-48 flex-1"
        />
        <Select
          value={profile}
          onValueChange={(v) =>
            setProfile(v === "work" ? "work" : v === "silent" ? "silent" : "gaming")
          }
        >
          <SelectTrigger className="w-44" aria-label="Game profile">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="gaming">Gaming</SelectItem>
            <SelectItem value="work">Work</SelectItem>
            <SelectItem value="silent">Silent</SelectItem>
          </SelectContent>
        </Select>
        <Button variant="outline" onClick={add} disabled={rows.length >= 50}>
          <Plus className="h-4 w-4" /> Add
        </Button>
      </div>
      <div className="divide-y divide-border border-y border-border">
        {rows.map((r, i) => (
          <div className="scan-row" key={r.exe}>
            <div className="flex min-w-0 items-center gap-3">
              <Checkbox
                checked={r.enabled}
                aria-label={`Enable ${r.exe}`}
                onCheckedChange={(v) =>
                  setRows(rows.map((row, n) => (n === i ? { ...row, enabled: v === true } : row)))
                }
              />
              <div>
                <p className="break-all text-sm font-medium">{r.exe}</p>
                <p className="mt-1 text-xs text-muted-foreground">
                  {r.profile} · {r.enabled ? "Enabled" : "Disabled"}
                </p>
              </div>
            </div>
            <Button
              variant="ghost"
              size="icon"
              aria-label={`Remove ${r.exe}`}
              onClick={() => setRows(rows.filter((_, n) => n !== i))}
            >
              <Trash2 className="h-4 w-4" />
            </Button>
          </div>
        ))}
      </div>
      {!rows.length && <p className="py-4 text-sm text-muted-foreground">No game profiles.</p>}
      <div className="flex flex-wrap items-center gap-4">
        <Button onClick={() => void save()} disabled={!getDesktop() || busy}>
          {busy && <Loader2 className="h-4 w-4 animate-spin" />}Save profiles
        </Button>
        <span className="text-sm text-muted-foreground">
          {status.active
            ? `Active: ${status.active.exe} / ${status.active.profile}`
            : "No automatic profile active"}
        </span>
      </div>
      <p role="status" className="text-sm text-muted-foreground">
        {message ||
          status.error ||
          (!getDesktop() ? "Saving and game detection require the Windows desktop app." : "")}
      </p>
    </div>
  );
}
function RecoveryView() {
  const [status, setStatus] = useState<RecoveryStatus>({}),
    [busy, setBusy] = useState(false),
    [message, setMessage] = useState("");
  const refresh = async () => {
    const api = getDesktop();
    if (!api) return;
    setBusy(true);
    try {
      setStatus(await api.listRecovery());
    } catch (e) {
      setMessage(String(e));
    } finally {
      setBusy(false);
    }
  };
  useEffect(() => {
    void refresh();
  }, []);
  const restore = async () => {
    setBusy(true);
    try {
      const r = await getDesktop()?.restoreFiles();
      setMessage(
        r?.ok
          ? "Restoration completed. Existing files were not overwritten."
          : (r?.error ?? "Restoration failed."),
      );
      await refresh();
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="space-y-5 pt-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h3 className="text-lg font-semibold">Recovery inventory</h3>
        <Button variant="outline" disabled={!getDesktop() || busy} onClick={() => void refresh()}>
          <RefreshCw className="h-4 w-4" /> Refresh
        </Button>
      </div>
      <Notice>
        New file cleanups keep a quarantine copy when possible. Old deletions, emptied Recycle Bin
        and DISM changes cannot be recovered here. App reinstalls require Microsoft Store; removed
        provisioning and app data are not restored.
      </Notice>
      <h4 className="text-sm font-semibold">Quarantined files · {status.files?.length ?? 0}</h4>
      <Button disabled={!status.files?.length || busy} onClick={() => void restore()}>
        <RotateCcw className="h-4 w-4" /> Restore available files
      </Button>
      <div className="max-h-60 overflow-auto">
        {status.files?.map((f) => (
          <p
            key={f.backup}
            className="break-all border-b border-border py-2 text-xs text-muted-foreground"
          >
            {f.original}
          </p>
        ))}
      </div>
      <h4 className="text-sm font-semibold">
        Removed Appx packages · {status.packages?.length ?? 0}
      </h4>
      <div className="divide-y divide-border">
        {status.packages?.map((p) => (
          <div key={p.PackageFullName} className="scan-row">
            <p className="break-all text-sm">{p.Name}</p>
            <Button
              variant="outline"
              size="sm"
              onClick={() => void getDesktop()?.openStore(p.Name)}
            >
              Microsoft Store
            </Button>
          </div>
        ))}
      </div>
      {!status.packages?.length && (
        <p className="text-sm text-muted-foreground">
          No removed packages recorded for this Windows user.
        </p>
      )}
      <p role="status" className="text-sm text-muted-foreground">
        {message ||
          status.error ||
          (!getDesktop() ? "Recovery inventory requires the Windows desktop app." : "")}
      </p>
    </div>
  );
}
function ReleaseView() {
  const [update, setUpdate] = useState<UpdateStatus>({
      state: "unconfigured",
      message: "Updates require a signed Windows installer and a configured HTTPS feed.",
    }),
    [busy, setBusy] = useState(false);
  useEffect(() => {
    const api = getDesktop();
    if (!api) return;
    api.updateStatus().then((r) => {
      if (r) setUpdate(r);
    });
    const timer = setInterval(
      () =>
        api.updateStatus().then((r) => {
          if (r) setUpdate(r);
        }),
      2000,
    );
    return () => clearInterval(timer);
  }, []);
  const action = async (kind: "check" | "download" | "install") => {
    const api = getDesktop();
    if (!api) return;
    if (
      kind === "install" &&
      !window.confirm("Restart SoftBit Optimizer and install the signed update?")
    )
      return;
    setBusy(true);
    try {
      setUpdate(
        await (kind === "check"
          ? api.checkUpdates()
          : kind === "download"
            ? api.downloadUpdate()
            : api.installUpdate()),
      );
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="space-y-6 pt-4">
      <section className="safety-section">
        <h3 className="text-lg font-semibold">Release channel: closed beta</h3>
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <Metric label="Windows hardware tests" value="Pending" />
          <Metric label="Anti-cheat verification" value="Pending" />
          <Metric label="Publisher signature" value="Not verified" />
          <Metric label="Update channel" value={update.state} />
        </div>
        <p className="mt-4 text-sm text-muted-foreground">{update.message}</p>
        <div className="mt-4 flex flex-wrap gap-2">
          <Button
            variant="outline"
            disabled={!getDesktop() || busy || update.state === "unconfigured"}
            onClick={() => void action("check")}
          >
            <RefreshCw className="h-4 w-4" /> Check updates
          </Button>
          {update.state === "available" && (
            <Button onClick={() => void action("download")} disabled={busy}>
              <ArrowDownToLine className="h-4 w-4" /> Download update
            </Button>
          )}
          {update.state === "downloaded" && (
            <Button onClick={() => void action("install")} disabled={busy}>
              Restart & install
            </Button>
          )}
        </div>
      </section>
      <section className="safety-section">
        <h3 className="text-lg font-semibold">Risk acknowledgement</h3>
        <div className="mt-3 space-y-3 text-sm leading-relaxed text-muted-foreground">
          <p>
            SoftBit Optimizer changes Windows settings and is provided as a closed beta without
            guarantees of stability, compatibility or performance. Use it at your own risk. Make an
            independent backup before system changes.
          </p>
          <p>
            Restore points can fail or be unavailable. Registry/service backups cover supported
            settings only. Some cleanup and debloat actions permanently delete files, app data or
            update rollback options.
          </p>
          <p>
            Advanced tweaks may weaken security, affect antivirus or prevent games using Vanguard,
            FACEIT or EAC from starting. No compatibility with Valorant or CS2 is currently
            certified.
          </p>
          <p>
            Diagnostics are stored locally, not automatically uploaded. They may include file paths
            or system details; review them before sharing. Local data remains on this computer.
          </p>
          <p>
            These notices do not waive any rights you have under applicable law. A
            publisher-specific legal review is still required before public distribution.
          </p>
        </div>
      </section>
    </div>
  );
}
