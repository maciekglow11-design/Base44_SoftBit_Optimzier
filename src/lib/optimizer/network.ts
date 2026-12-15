// Network lab — latency to game regions + DNS benchmark (all measured locally).

export interface LatencyRow {
  name: string;
  host: string;
  avg: number | null;
  min: number | null;
  jitter: number | null;
  loss: number; // 0-100
}

export interface DnsRow {
  name: string;
  ip: string | null; // null = current system DNS
  avg: number | null;
  fail: number;
}

export interface NetReport {
  gateway: LatencyRow | null;
  regions: LatencyRow[];
  dns: DnsRow[];
}

export const DNS_PROVIDERS: { name: string; ips: [string, string] }[] = [
  { name: "Cloudflare", ips: ["1.1.1.1", "1.0.0.1"] },
  { name: "Google", ips: ["8.8.8.8", "8.8.4.4"] },
  { name: "Quad9", ips: ["9.9.9.9", "149.112.112.112"] },
  { name: "OpenDNS", ips: ["208.67.222.222", "208.67.220.220"] },
  { name: "AdGuard", ips: ["94.140.14.14", "94.140.15.15"] },
];

const REGIONS = [
  ["EU - Frankfurt", "ec2.eu-central-1.amazonaws.com"],
  ["EU - Stockholm", "ec2.eu-north-1.amazonaws.com"],
  ["EU - Paris", "ec2.eu-west-3.amazonaws.com"],
  ["EU - London", "ec2.eu-west-2.amazonaws.com"],
  ["EU - Ireland", "ec2.eu-west-1.amazonaws.com"],
  ["US - N. Virginia", "ec2.us-east-1.amazonaws.com"],
  ["US - Oregon", "ec2.us-west-2.amazonaws.com"],
  ["SA - Sao Paulo", "ec2.sa-east-1.amazonaws.com"],
  ["Asia - Tokyo", "ec2.ap-northeast-1.amazonaws.com"],
  ["Asia - Singapore", "ec2.ap-southeast-1.amazonaws.com"],
  ["Oceania - Sydney", "ec2.ap-southeast-2.amazonaws.com"],
];

const DOMAINS = [
  "google.com",
  "youtube.com",
  "amazon.com",
  "wikipedia.org",
  "steampowered.com",
  "epicgames.com",
  "riotgames.com",
  "discord.com",
  "twitch.tv",
  "cloudflare.com",
];

export const NET_MARKER = "__SB_NET__";

/** Non-admin PowerShell that prints one JSON line prefixed with NET_MARKER. */
export const NET_TEST_SCRIPT = String.raw`
$ErrorActionPreference = 'SilentlyContinue'
function SbStat($name, $host_, $samples, $sent) {
  $ok = @($samples)
  $avg = $null; $min = $null; $jit = $null
  if ($ok.Count -gt 0) {
    $avg = [math]::Round(($ok | Measure-Object -Average).Average, 1)
    $min = [math]::Round(($ok | Measure-Object -Minimum).Minimum, 1)
    $var = 0.0; foreach ($v in $ok) { $var += [math]::Pow($v - $avg, 2) }
    $jit = [math]::Round([math]::Sqrt($var / $ok.Count), 1)
  }
  [pscustomobject]@{ name = $name; host = $host_; avg = $avg; min = $min; jitter = $jit; loss = [math]::Round((($sent - $ok.Count) / $sent) * 100) }
}
function TcpSamples($h) {
  $r = @()
  for ($i = 0; $i -lt 7; $i++) {
    $sw = [Diagnostics.Stopwatch]::StartNew()
    $c = New-Object Net.Sockets.TcpClient
    try { $t = $c.ConnectAsync($h, 443); if ($t.Wait(1500) -and $c.Connected -and $i -gt 0) { $r += $sw.Elapsed.TotalMilliseconds } } catch {}
    $c.Close()
    Start-Sleep -Milliseconds 40
  }
  ,$r
}
$gw = $null
$route = Get-NetRoute -DestinationPrefix '0.0.0.0/0' | Sort-Object RouteMetric | Select-Object -First 1
if ($route) {
  $p = New-Object Net.NetworkInformation.Ping
  $s = @(); for ($i = 0; $i -lt 8; $i++) { $rep = $p.Send($route.NextHop, 1000); if ($rep.Status -eq 'Success') { $s += [double]$rep.RoundtripTime }; Start-Sleep -Milliseconds 80 }
  $gw = SbStat 'Router / gateway' $route.NextHop $s 8
}
$regions = @()
foreach ($x in @(__REGIONS__)) { $regions += SbStat $x[0] $x[1] (TcpSamples $x[1]) 6 }
$dns = @()
$servers = @(@('System default', $null), __DNS__)
foreach ($sv in $servers) {
  $times = @(); $fail = 0
  foreach ($d in @(__DOMAINS__)) {
    $sw = [Diagnostics.Stopwatch]::StartNew()
    try {
      if ($sv[1]) { Resolve-DnsName -Name $d -Server $sv[1] -Type A -DnsOnly -QuickTimeout -ErrorAction Stop | Out-Null }
      else { Resolve-DnsName -Name $d -Type A -DnsOnly -QuickTimeout -ErrorAction Stop | Out-Null }
      $times += $sw.Elapsed.TotalMilliseconds
    } catch { $fail++ }
  }
  $avg = $null; if ($times.Count -gt 0) { $avg = [math]::Round(($times | Measure-Object -Average).Average, 1) }
  $dns += [pscustomobject]@{ name = $sv[0]; ip = $sv[1]; avg = $avg; fail = $fail }
}
$report = [pscustomobject]@{ gateway = $gw; regions = $regions; dns = $dns }
Write-Output ('__MARK__' + (ConvertTo-Json -InputObject $report -Compress -Depth 5))
`
  .replace(
    "__REGIONS__",
    REGIONS.map(([n, h]) => `,@('${n}','${h}')`)
      .join("")
      .slice(1),
  )
  .replace("__DNS__", DNS_PROVIDERS.map((d) => `@('${d.name}','${d.ips[0]}')`).join(","))
  .replace("__DOMAINS__", DOMAINS.map((d) => `'${d}'`).join(","))
  .replace("__MARK__", NET_MARKER);

export function parseNetReport(output: string): NetReport | null {
  const i = output.lastIndexOf(NET_MARKER);
  if (i === -1) return null;
  const line = output.slice(i + NET_MARKER.length).split(/\r?\n/)[0] ?? "";
  try {
    const j = JSON.parse(line) as NetReport;
    return {
      gateway: j.gateway ?? null,
      regions: Array.isArray(j.regions) ? j.regions : [],
      dns: Array.isArray(j.dns) ? j.dns : [],
    };
  } catch {
    return null;
  }
}

export const HOST_MARKER = "__SB_HOST__";
const HOST_RE =
  /^(?=.{1,253}$)([a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?)(\.[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?)*$/i;
const IPV6_RE = /^[0-9a-f:]{2,39}$/i;

/** Strictly validated so the value can be embedded in a PowerShell script safely. */
export function parseHostInput(raw: string): { host: string; port: number } | null {
  const input = raw
    .trim()
    .replace(/^[a-z]+:\/\//i, "")
    .replace(/\/.*$/, "");
  if (!input || input.length > 260) return null;
  let host = input;
  let port = 443;
  const m = input.match(/^([^:\]]+):(\d{1,5})$/);
  if (m?.[1] && m[2]) {
    host = m[1];
    port = Number(m[2]);
  }
  if (!Number.isInteger(port) || port < 1 || port > 65535) return null;
  if (!HOST_RE.test(host) && !IPV6_RE.test(host)) return null;
  return { host, port };
}

export interface HostReport {
  host: string;
  port: number;
  samples: number[];
  sent: number;
  avg: number | null;
  min: number | null;
  max: number | null;
  jitter: number | null;
  loss: number;
}

/** 20 TCP-connect samples to one host. Works for any game server IP/port that accepts TCP. */
export function hostTestScript(host: string, port: number): string {
  return String.raw`
$ErrorActionPreference = 'SilentlyContinue'
$h = '${host}'; $port = ${port}; $sent = 20; $s = @()
for ($i = 0; $i -lt $sent; $i++) {
  $sw = [Diagnostics.Stopwatch]::StartNew()
  $c = New-Object Net.Sockets.TcpClient
  try { $t = $c.ConnectAsync($h, $port); if ($t.Wait(1500) -and $c.Connected) { $s += [math]::Round($sw.Elapsed.TotalMilliseconds, 1) } } catch {}
  $c.Close()
  Start-Sleep -Milliseconds 120
}
$o = [pscustomobject]@{ host = $h; port = $port; samples = @($s); sent = $sent }
Write-Output ('${HOST_MARKER}' + (ConvertTo-Json -InputObject $o -Compress -Depth 4))
`;
}

export function parseHostReport(output: string): HostReport | null {
  const i = output.lastIndexOf(HOST_MARKER);
  if (i === -1) return null;
  const line = output.slice(i + HOST_MARKER.length).split(/\r?\n/)[0] ?? "";
  try {
    const j = JSON.parse(line) as {
      host: string;
      port: number;
      samples: number | number[];
      sent: number;
    };
    const samples = (Array.isArray(j.samples) ? j.samples : [j.samples]).filter(
      (n): n is number => typeof n === "number" && Number.isFinite(n),
    );
    const sent = j.sent > 0 ? j.sent : 20;
    const avg = samples.length ? samples.reduce((a, b) => a + b, 0) / samples.length : null;
    const jitter =
      avg == null
        ? null
        : Math.sqrt(samples.reduce((a, b) => a + (b - avg) ** 2, 0) / samples.length);
    const r1 = (n: number | null) => (n == null ? null : Math.round(n * 10) / 10);
    return {
      host: j.host,
      port: j.port,
      samples,
      sent,
      avg: r1(avg),
      min: samples.length ? Math.min(...samples) : null,
      max: samples.length ? Math.max(...samples) : null,
      jitter: r1(jitter),
      loss: Math.round(((sent - samples.length) / sent) * 100),
    };
  } catch {
    return null;
  }
}

// ---------------------------------------------------------------------
// Game region scanner. Valve publishes the relay list of Steam Datagram Relay
// (used by CS2, Dota 2, Deadlock, TF2). The script downloads that live list
// and pings one relay per datacenter, so the numbers are real, not estimated.
// ---------------------------------------------------------------------

export const GAME_MARKER = "__SB_GAME__";

export const STEAM_GAMES = [
  { appId: 730, name: "Counter-Strike 2" },
  { appId: 570, name: "Dota 2" },
  { appId: 1422450, name: "Deadlock" },
  { appId: 440, name: "Team Fortress 2" },
] as const;

export interface GamePop {
  code: string;
  desc: string;
  avg: number | null;
  min: number | null;
  jitter: number | null;
  loss: number;
}

export interface GameScan {
  appId: number;
  pops: GamePop[];
}

/** appId is validated against the allow-list, so only a known integer reaches the script. */
export function gameScanScript(appId: number): string | null {
  if (!STEAM_GAMES.some((g) => g.appId === appId)) return null;
  return String.raw`
$ErrorActionPreference = 'SilentlyContinue'
$cfg = $null
try { $cfg = Invoke-RestMethod -Uri 'https://api.steampowered.com/ISteamApps/GetSDRConfig/v1?appid=${appId}' -TimeoutSec 15 } catch {}
if (-not $cfg -or -not $cfg.pops) { Write-Output ('${GAME_MARKER}' + '{"appId":${appId},"pops":[],"error":"config"}'); return }
$pops = @()
foreach ($p in $cfg.pops.PSObject.Properties) {
  $relays = @($p.Value.relays)
  if ($relays.Count -gt 0 -and $relays[0].ipv4) { $pops += [pscustomobject]@{ code = $p.Name; desc = [string]$p.Value.desc; ip = [string]$relays[0].ipv4 } }
}
$rounds = 7
$res = @{}
foreach ($p in $pops) { $res[$p.code] = New-Object System.Collections.ArrayList }
for ($i = 0; $i -lt $rounds; $i++) {
  $jobs = @{}
  foreach ($p in $pops) { $png = New-Object Net.NetworkInformation.Ping; $jobs[$p.code] = $png.SendPingAsync($p.ip, 1000) }
  foreach ($p in $pops) {
    try { $rep = $jobs[$p.code].Result; if ($rep.Status -eq 'Success' -and $i -gt 0) { [void]$res[$p.code].Add([double]$rep.RoundtripTime) } } catch {}
  }
  Start-Sleep -Milliseconds 120
}
$out = @()
foreach ($p in $pops) { $out += [pscustomobject]@{ code = $p.code; desc = $p.desc; samples = @($res[$p.code]) } }
$o = [pscustomobject]@{ appId = ${appId}; pops = $out }
Write-Output ('${GAME_MARKER}' + (ConvertTo-Json -InputObject $o -Compress -Depth 5))
`;
}

export function parseGameScan(output: string): GameScan | null {
  const i = output.lastIndexOf(GAME_MARKER);
  if (i === -1) return null;
  const line = output.slice(i + GAME_MARKER.length).split(/\r?\n/)[0] ?? "";
  try {
    const j = JSON.parse(line) as {
      appId: number;
      pops: { code: string; desc: string; samples?: number | number[] }[];
    };
    const sent = 6;
    const r1 = (n: number) => Math.round(n * 10) / 10;
    const pops: GamePop[] = (Array.isArray(j.pops) ? j.pops : []).map((p) => {
      const raw = p.samples == null ? [] : Array.isArray(p.samples) ? p.samples : [p.samples];
      const s = raw.filter((n): n is number => typeof n === "number" && Number.isFinite(n));
      const avg = s.length ? s.reduce((a, b) => a + b, 0) / s.length : null;
      const jitter =
        avg == null ? null : Math.sqrt(s.reduce((a, b) => a + (b - avg) ** 2, 0) / s.length);
      return {
        code: p.code,
        desc: p.desc,
        avg: avg == null ? null : r1(avg),
        min: s.length ? Math.min(...s) : null,
        jitter: jitter == null ? null : r1(jitter),
        loss: Math.max(0, Math.round(((sent - s.length) / sent) * 100)),
      };
    });
    return { appId: j.appId, pops };
  } catch {
    return null;
  }
}

/** Datacenters that answered, best first. Unreachable ones are dropped (relays may block ICMP). */
export function rankGamePops(scan: GameScan): GamePop[] {
  return scan.pops
    .filter((p) => p.avg != null)
    .sort((a, b) => (a.avg ?? 0) - (b.avg ?? 0) || a.loss - b.loss);
}

export interface NetVerdict {
  grade: "excellent" | "good" | "fair" | "poor";
  summary: string;
  tips: string[];
}

/** Plain-language summary of what the measured numbers mean for online games. */
export function netVerdict(report: NetReport): NetVerdict {
  const tips: string[] = [];
  const reachable = report.regions.filter((r) => r.avg != null);
  const best = [...reachable].sort((a, b) => (a.avg ?? 0) - (b.avg ?? 0))[0];
  const worstJitter = Math.max(0, ...reachable.slice(0, 3).map((r) => r.jitter ?? 0));
  const loss = Math.max(0, report.gateway?.loss ?? 0, best?.loss ?? 0);

  if (report.gateway?.avg != null && report.gateway.avg > 15)
    tips.push("Your router answers slowly: use Ethernet or move closer to the access point.");
  if (loss > 0)
    tips.push("Packet loss detected: check the cable, Wi-Fi signal and background uploads.");
  if (worstJitter > 8)
    tips.push("High jitter: pause cloud sync, streams and torrents while gaming.");
  const sysDns = report.dns.find((d) => d.ip == null)?.avg ?? null;
  const bestDns = [...report.dns]
    .filter((d) => d.ip && d.avg != null)
    .sort((a, b) => (a.avg ?? 0) - (b.avg ?? 0))[0];
  if (sysDns != null && bestDns?.avg != null && sysDns - bestDns.avg > 15)
    tips.push(
      `${bestDns.name} DNS is ${Math.round(sysDns - bestDns.avg)} ms faster than your current DNS.`,
    );

  if (!best?.avg) return { grade: "poor", summary: "No game region could be reached.", tips };
  const ms = best.avg;
  const grade =
    loss > 2 || ms > 120
      ? "poor"
      : loss > 0 || ms > 70 || worstJitter > 12
        ? "fair"
        : ms > 35
          ? "good"
          : "excellent";
  return {
    grade,
    summary: `Best region: ${best.name} at ${ms} ms (jitter ${best.jitter ?? "-"} ms, loss ${best.loss}%).`,
    tips,
  };
}

export function reportToText(report: NetReport): string {
  const row = (r: LatencyRow) =>
    `${r.name.padEnd(20)} ${r.avg == null ? "unreachable" : `${r.avg} ms`}  jitter ${r.jitter ?? "-"}  loss ${r.loss}%`;
  return [
    `SoftBit Network Lab - ${new Date().toISOString()}`,
    report.gateway ? `Router ${report.gateway.host}: ${row(report.gateway)}` : "Router: n/a",
    "",
    "Regions",
    ...[...report.regions].sort((a, b) => (a.avg ?? 9999) - (b.avg ?? 9999)).map(row),
    "",
    "DNS",
    ...[...report.dns]
      .sort((a, b) => (a.avg ?? 9999) - (b.avg ?? 9999))
      .map(
        (d) =>
          `${d.name.padEnd(20)} ${d.avg == null ? "failed" : `${d.avg} ms`}${d.fail ? ` (${d.fail} failed)` : ""}`,
      ),
  ].join("\n");
}

export function applyDnsScript(ips: [string, string]): string {
  return [
    `$ad = Get-NetAdapter -Physical | Where-Object Status -eq 'Up'`,
    `foreach ($a in $ad) { Set-DnsClientServerAddress -InterfaceIndex $a.ifIndex -ServerAddresses ('${ips[0]}','${ips[1]}') }`,
    `ipconfig /flushdns | Out-Null`,
    `Write-Host 'DNS set to ${ips[0]} / ${ips[1]}' -ForegroundColor Green`,
  ].join("\n");
}

export const RESET_DNS_SCRIPT = [
  `$ad = Get-NetAdapter -Physical | Where-Object Status -eq 'Up'`,
  `foreach ($a in $ad) { Set-DnsClientServerAddress -InterfaceIndex $a.ifIndex -ResetServerAddresses }`,
  `ipconfig /flushdns | Out-Null`,
  `Write-Host 'DNS reset to automatic (DHCP).' -ForegroundColor Green`,
].join("\n");

export function latencyTone(ms: number | null): string {
  if (ms == null) return "text-muted-foreground";
  if (ms < 40) return "text-emerald-400";
  if (ms < 90) return "text-lime-400";
  if (ms < 160) return "text-amber-400";
  return "text-rose-400";
}
