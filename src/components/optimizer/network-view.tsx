import { useEffect, useMemo, useState } from "react";
import { Copy, Crosshair, Gamepad2, Globe2, Play, RotateCcw, Router, Wifi } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { useRunScript } from "@/lib/optimizer/desktop-hooks";
import {
  DNS_PROVIDERS,
  NET_TEST_SCRIPT,
  RESET_DNS_SCRIPT,
  STEAM_GAMES,
  applyDnsScript,
  gameScanScript,
  hostTestScript,
  latencyTone,
  netVerdict,
  parseGameScan,
  parseHostInput,
  parseHostReport,
  parseNetReport,
  rankGamePops,
  reportToText,
  type GameScan,
  type HostReport,
  type NetReport,
} from "@/lib/optimizer/network";
import { EmptyState, Panel } from "./bits";

function Bar({ value, max, tone }: { value: number | null; max: number; tone: string }) {
  const w = value == null ? 0 : Math.max(4, Math.min(100, (value / max) * 100));
  return (
    <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
      <div className={cn("h-full rounded-full transition-all", tone)} style={{ width: `${w}%` }} />
    </div>
  );
}

const barTone = (ms: number | null) =>
  ms == null
    ? "bg-muted"
    : ms < 40
      ? "bg-emerald-500"
      : ms < 90
        ? "bg-lime-500"
        : ms < 160
          ? "bg-amber-500"
          : "bg-rose-500";

const GRADE_STYLE = {
  excellent: "bg-emerald-500/15 text-emerald-400",
  good: "bg-lime-500/15 text-lime-400",
  fair: "bg-amber-500/15 text-amber-400",
  poor: "bg-rose-500/15 text-rose-400",
} as const;

function HostTester() {
  const runner = useRunScript();
  const [input, setInput] = useState("");
  const [result, setResult] = useState<HostReport | null>(null);
  const [error, setError] = useState<string | null>(null);

  const start = () => {
    const parsed = parseHostInput(input);
    if (!parsed) {
      setError("Enter a hostname or IP, optionally with a port (e.g. 192.0.2.10:27015).");
      return;
    }
    setError(null);
    setResult(null);
    void runner.run(hostTestScript(parsed.host, parsed.port), false);
  };

  useEffect(() => {
    if (!runner.done) return;
    const parsed = parseHostReport(runner.output);
    if (parsed) setResult(parsed);
    else setError("The test did not return a result.");
  }, [runner.done, runner.output]);

  return (
    <Panel
      title="Test a specific server"
      subtitle="Paste a game server IP or hostname (TCP) to measure real ping, jitter and loss"
      icon={<Crosshair className="h-4 w-4" />}
    >
      <form
        className="flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          start();
        }}
      >
        <Input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="host or IP[:port]  (default port 443)"
          aria-label="Server host or IP address"
          className="h-8 text-xs"
          spellCheck={false}
        />
        <Button
          type="submit"
          size="sm"
          className="h-8 text-xs"
          disabled={runner.running || !input.trim()}
        >
          {runner.running ? "Testing… (≈5 s)" : "Test"}
        </Button>
      </form>
      {error && <p className="mt-3 text-xs text-amber-300/90">{error}</p>}
      {result && (
        <div className="mt-4 grid grid-cols-2 gap-3 text-xs sm:grid-cols-4">
          {(
            [
              [
                "Average",
                result.avg == null ? "no reply" : `${result.avg} ms`,
                latencyTone(result.avg),
              ],
              [
                "Best / worst",
                result.min == null
                  ? "-"
                  : `${Math.round(result.min)} / ${Math.round(result.max ?? 0)} ms`,
                "",
              ],
              ["Jitter", result.jitter == null ? "-" : `${result.jitter} ms`, ""],
              [
                "Packet loss",
                `${result.loss}%`,
                result.loss > 0 ? "text-rose-400" : "text-emerald-400",
              ],
            ] as const
          ).map(([label, value, tone]) => (
            <div key={label} className="rounded-md border border-border/60 bg-muted/30 px-3 py-2">
              <div className="text-[11px] text-muted-foreground">{label}</div>
              <div className={cn("mt-0.5 text-sm font-semibold tabular-nums", tone)}>{value}</div>
            </div>
          ))}
        </div>
      )}
      <p className="mt-3 text-[11px] text-muted-foreground">
        Measures TCP connection time, which tracks the network distance to the server. Servers that
        only accept UDP will show as unreachable here.
      </p>
    </Panel>
  );
}

function GameScanner() {
  const runner = useRunScript();
  const [appId, setAppId] = useState<number>(STEAM_GAMES[0].appId);
  const [scan, setScan] = useState<GameScan | null>(null);
  const [error, setError] = useState<string | null>(null);

  const ranked = useMemo(() => (scan ? rankGamePops(scan) : []), [scan]);
  const top = ranked.slice(0, 8);
  const maxMs = Math.max(120, ...top.map((p) => p.avg ?? 0));
  const gameName = STEAM_GAMES.find((g) => g.appId === scan?.appId)?.name;

  const start = () => {
    const script = gameScanScript(appId);
    if (!script) return;
    setError(null);
    setScan(null);
    void runner.run(script, false);
  };

  useEffect(() => {
    if (!runner.done) return;
    const parsed = parseGameScan(runner.output);
    if (!parsed) setError("The scan did not return a result.");
    else if (!parsed.pops.length)
      setError("Could not download the server list from Steam. Check your connection.");
    else if (!rankGamePops(parsed).length)
      setError("No datacenter answered. Your firewall or ISP may block ICMP ping.");
    else setScan(parsed);
  }, [runner.done, runner.output]);

  return (
    <Panel
      title="Best server region for your game"
      subtitle="Pings the real Steam Datagram Relay datacenters used by Valve games"
      icon={<Gamepad2 className="h-4 w-4" />}
    >
      <div className="flex flex-wrap items-center gap-2">
        <div className="flex flex-wrap gap-1.5" role="radiogroup" aria-label="Game">
          {STEAM_GAMES.map((g) => (
            <Button
              key={g.appId}
              type="button"
              role="radio"
              aria-checked={appId === g.appId}
              size="sm"
              variant={appId === g.appId ? "default" : "outline"}
              className="h-8 text-xs"
              disabled={runner.running}
              onClick={() => setAppId(g.appId)}
            >
              {g.name}
            </Button>
          ))}
        </div>
        <Button
          size="sm"
          className="ml-auto h-8 gap-1.5 text-xs"
          onClick={start}
          disabled={runner.running}
        >
          <Play className="h-3.5 w-3.5" />
          {runner.running ? "Scanning… (≈15 s)" : "Scan regions"}
        </Button>
      </div>
      {error && (
        <p className="mt-3 rounded-md border border-amber-500/20 bg-amber-500/5 px-3 py-2 text-xs text-amber-300/90">
          {error}
        </p>
      )}
      {top.length > 0 && (
        <div className="mt-4">
          <p className="text-sm">
            Best datacenter for {gameName}: <span className="font-semibold">{top[0]?.desc}</span>
            <span className={cn("ml-2 tabular-nums", latencyTone(top[0]?.avg ?? null))}>
              {top[0]?.avg} ms
            </span>
          </p>
          <ul className="mt-3 space-y-3">
            {top.map((p, i) => (
              <li key={p.code}>
                <div className="mb-1 flex items-center justify-between gap-3 text-xs">
                  <span className="font-medium">
                    {p.desc}
                    {i === 0 && (
                      <span className="ml-2 rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] font-normal text-emerald-400">
                        best
                      </span>
                    )}
                  </span>
                  <span className={cn("tabular-nums", latencyTone(p.avg))}>
                    {p.avg} ms
                    <span className="ml-2 text-[11px] text-muted-foreground">
                      ±{p.jitter ?? "–"} · loss {p.loss}%
                    </span>
                  </span>
                </div>
                <Bar value={p.avg} max={maxMs} tone={barTone(p.avg)} />
              </li>
            ))}
          </ul>
        </div>
      )}
      <p className="mt-3 text-[11px] text-muted-foreground">
        Uses Valve&apos;s public relay list and ICMP ping to one relay per datacenter. Pick the
        lowest-ping region in the game&apos;s server or matchmaking settings where it offers a
        choice. Some relays may not answer ping and are hidden.
      </p>
    </Panel>
  );
}

export function NetworkView() {
  const runner = useRunScript();
  const [report, setReport] = useState<NetReport | null>(null);
  const [failed, setFailed] = useState(false);
  const [copied, setCopied] = useState(false);
  const verdict = useMemo(() => (report ? netVerdict(report) : null), [report]);

  const copyReport = async () => {
    if (!report) return;
    try {
      await navigator.clipboard.writeText(reportToText(report));
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      setFailed(true);
    }
  };

  const regions = useMemo(
    () => [...(report?.regions ?? [])].sort((a, b) => (a.avg ?? 9999) - (b.avg ?? 9999)),
    [report],
  );
  const dns = useMemo(
    () => [...(report?.dns ?? [])].sort((a, b) => (a.avg ?? 9999) - (b.avg ?? 9999)),
    [report],
  );
  const maxRegion = Math.max(150, ...regions.map((r) => r.avg ?? 0));
  const maxDns = Math.max(60, ...dns.map((d) => d.avg ?? 0));

  const start = () => {
    setFailed(false);
    setReport(null);
    void runner.run(NET_TEST_SCRIPT, false);
  };

  // Parse the streamed output once the run has finished
  useEffect(() => {
    if (!runner.done) return;
    const parsed = parseNetReport(runner.output);
    if (parsed && (parsed.regions.length || parsed.dns.length)) setReport(parsed);
    else if (runner.done.ok === false || !parsed) setFailed(true);
  }, [runner.done, runner.output]);

  const gw = report?.gateway;
  const gwHint =
    gw?.avg != null && gw.avg > 15
      ? "Your router is slow to answer — a weak Wi-Fi signal or a busy network is adding lag before packets even leave home. Use Ethernet if you can."
      : gw?.loss && gw.loss > 0
        ? "Packet loss to your router — check the Wi-Fi signal / cable."
        : null;

  if (!runner.isDesktop) {
    return (
      <Panel
        title="Network Lab"
        subtitle="Ping & DNS benchmark"
        icon={<Wifi className="h-4 w-4" />}
      >
        <EmptyState
          icon={<Wifi className="h-8 w-8" />}
          title="Requires the desktop app"
          hint="Open SoftBit Optimizer as the Windows desktop app to measure latency and benchmark DNS on your PC."
        />
      </Panel>
    );
  }

  return (
    <div className="grid gap-5">
      <Panel
        title="Network Lab"
        subtitle="Measures real latency from YOUR connection — nothing is faked"
        icon={<Wifi className="h-4 w-4" />}
        action={
          <Button
            size="sm"
            className="h-8 gap-1.5 text-xs"
            onClick={start}
            disabled={runner.running}
          >
            <Play className="h-3.5 w-3.5" />
            {runner.running ? "Testing… (≈30 s)" : report ? "Run again" : "Run test"}
          </Button>
        }
      >
        <p className="text-xs leading-relaxed text-muted-foreground">
          Tests your router, 11 worldwide regions (hosted on major cloud data centers — a good proxy
          for game-server distance) and 6 DNS resolvers. Pick the region closest to you in-game and
          the fastest DNS below. For best results, close downloads and streams first.
        </p>
        {failed && (
          <p className="mt-3 rounded-md border border-amber-500/20 bg-amber-500/5 px-3 py-2 text-xs text-amber-300/90">
            The test did not return a result. Check your connection and try again.
          </p>
        )}
      </Panel>

      <GameScanner />

      <HostTester />

      {report && verdict && (
        <>
          <Panel
            title="Result"
            subtitle="What your numbers mean for online games"
            icon={<Wifi className="h-4 w-4" />}
            action={
              <Button
                variant="outline"
                size="sm"
                className="h-8 gap-1.5 text-xs"
                onClick={() => void copyReport()}
              >
                <Copy className="h-3.5 w-3.5" />
                {copied ? "Copied" : "Copy report"}
              </Button>
            }
          >
            <div className="flex items-start gap-3">
              <span
                className={cn(
                  "rounded-full px-2.5 py-0.5 text-[11px] font-semibold uppercase",
                  GRADE_STYLE[verdict.grade],
                )}
              >
                {verdict.grade}
              </span>
              <p className="text-sm">{verdict.summary}</p>
            </div>
            {verdict.tips.length > 0 && (
              <ul className="mt-3 list-disc space-y-1 pl-5 text-xs text-muted-foreground">
                {verdict.tips.map((t) => (
                  <li key={t}>{t}</li>
                ))}
              </ul>
            )}
          </Panel>

          {gw && (
            <Panel
              title="Local network"
              subtitle="Latency to your router"
              icon={<Router className="h-4 w-4" />}
            >
              <div className="flex items-center justify-between text-sm">
                <span className="text-muted-foreground">{gw.host}</span>
                <span className={cn("font-semibold tabular-nums", latencyTone(gw.avg))}>
                  {gw.avg == null ? "no reply" : `${gw.avg} ms`}
                  <span className="ml-2 text-xs font-normal text-muted-foreground">
                    jitter {gw.jitter ?? "–"} ms · loss {gw.loss}%
                  </span>
                </span>
              </div>
              {gwHint && (
                <p className="mt-3 rounded-md border border-amber-500/20 bg-amber-500/5 px-3 py-2 text-xs text-amber-300/90">
                  {gwHint}
                </p>
              )}
            </Panel>
          )}

          <Panel title="Regions" subtitle="Lowest ping first" icon={<Globe2 className="h-4 w-4" />}>
            <ul className="space-y-3">
              {regions.map((r, i) => (
                <li key={r.name}>
                  <div className="mb-1 flex items-center justify-between text-xs">
                    <span className="font-medium">
                      {r.name}
                      {i === 0 && r.avg != null && (
                        <span className="ml-2 rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] font-normal text-emerald-400">
                          best
                        </span>
                      )}
                    </span>
                    <span className={cn("tabular-nums", latencyTone(r.avg))}>
                      {r.avg == null ? "unreachable" : `${r.avg} ms`}
                      <span className="ml-2 text-[11px] text-muted-foreground">
                        ±{r.jitter ?? "–"} · loss {r.loss}%
                      </span>
                    </span>
                  </div>
                  <Bar value={r.avg} max={maxRegion} tone={barTone(r.avg)} />
                </li>
              ))}
            </ul>
          </Panel>

          <Panel
            title="DNS benchmark"
            subtitle="Average lookup time over 10 popular gaming/web domains"
            icon={<Globe2 className="h-4 w-4" />}
            action={
              <Button
                variant="outline"
                size="sm"
                className="h-8 gap-1.5 text-xs"
                onClick={() => runner.run(RESET_DNS_SCRIPT, true)}
                disabled={runner.running}
                title="Back to automatic (DHCP) DNS — asks for admin"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Reset to automatic
              </Button>
            }
          >
            <ul className="space-y-3">
              {dns.map((d, i) => {
                const prov = DNS_PROVIDERS.find((p) => p.name === d.name);
                return (
                  <li key={d.name}>
                    <div className="mb-1 flex items-center justify-between gap-3 text-xs">
                      <span className="font-medium">
                        {d.name}
                        {d.ip && (
                          <span className="ml-2 font-normal text-muted-foreground">{d.ip}</span>
                        )}
                        {i === 0 && d.avg != null && (
                          <span className="ml-2 rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] font-normal text-emerald-400">
                            fastest
                          </span>
                        )}
                      </span>
                      <span className="flex items-center gap-3">
                        <span className={cn("tabular-nums", latencyTone(d.avg))}>
                          {d.avg == null ? "failed" : `${d.avg} ms`}
                          {d.fail > 0 && (
                            <span className="ml-1 text-[11px] text-muted-foreground">
                              ({d.fail} failed)
                            </span>
                          )}
                        </span>
                        {prov && (
                          <Button
                            variant="secondary"
                            size="sm"
                            className="h-6 px-2 text-[11px]"
                            onClick={() => runner.run(applyDnsScript(prov.ips), true)}
                            disabled={runner.running}
                          >
                            Use
                          </Button>
                        )}
                      </span>
                    </div>
                    <Bar value={d.avg} max={maxDns} tone={barTone(d.avg ? d.avg * 2 : null)} />
                  </li>
                );
              })}
            </ul>
            <p className="mt-4 text-[11px] text-muted-foreground">
              “Use” sets the DNS on your active adapters (Windows asks for admin). DNS speeds up
              loading lookups and matchmaking — it does not change in-game ping.
            </p>
          </Panel>
        </>
      )}
    </div>
  );
}
