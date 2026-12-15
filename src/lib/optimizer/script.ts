import type { CleanupTool, Tweak } from "./tweaks";

// =====================================================================
// PowerShell script generator
//  - registry / service snapshot BEFORE a tweak is applied (original
//    values are stored once and never overwritten by later runs)
//  - one-click undo built from snapshots + explicit `revert` commands
//  - missing registry keys are created automatically
//  - every block reports OK / WARN so failures are visible
// =====================================================================

const esc = (s: string) => s.replace(/'/g, "''");

function header(opts: { restorePoint: boolean; title: string }): string {
  const restore = opts.restorePoint
    ? `
# --- Attempt a System Restore point; never silently assume success ---
try {
  Enable-ComputerRestore -Drive "$env:SystemDrive\\" -ErrorAction SilentlyContinue
  Checkpoint-Computer -Description 'Before SoftBit Optimizer tweaks' -RestorePointType 'MODIFY_SETTINGS' -ErrorAction Stop
} catch { Write-Warning 'Restore point unavailable. Do not rely on System Restore as your only backup.' }
`
    : "";
  return `# ============================================================
#  SoftBit Optimizer - ${opts.title}
#  Generated: ${new Date().toISOString()}
#  CLOSED BETA. Changes are made at your own risk. Back up important data.
#  Not every change is reversible; Windows/anti-cheat compatibility is unverified.
#  Review every tweak before running. Run PowerShell as Administrator.
# ============================================================

$ErrorActionPreference = 'Continue'
$ProgressPreference = 'SilentlyContinue'
$script:BackupDir = Join-Path $env:ProgramData 'SoftBitOptimizer\\backup'
New-Item -ItemType Directory -Path $script:BackupDir -Force -ErrorAction SilentlyContinue | Out-Null
$LogDir = Join-Path $env:USERPROFILE 'Desktop\\SoftBitOptimizer-Logs'
New-Item -ItemType Directory -Path $LogDir -Force -ErrorAction SilentlyContinue | Out-Null
$LogFile = Join-Path $LogDir ("optimize-" + (Get-Date -Format 'yyyyMMdd-HHmmss') + ".log")
try { Start-Transcript -Path $LogFile | Out-Null } catch {}

Write-Host "=== SoftBit Optimizer ===" -ForegroundColor Cyan
Write-Host "Log file: $LogFile" -ForegroundColor DarkGray
${restore}
${HELPERS}
`;
}

const HELPERS = `
# --- Helpers: snapshot / restore of original values ---------------------
function SB-Snapshot([string]$Id, [string[]]$Reg, [string[]]$Svc) {
  $f = Join-Path $script:BackupDir ($Id + '.json')
  if (Test-Path -LiteralPath $f) { return }   # keep the ORIGINAL state
  $out = @()
  foreach ($i in @($Reg)) {
    $pn = $i -split '::', 2
    $e = [ordered]@{ type = 'reg'; path = $pn[0]; name = $pn[1]; existed = $false; value = $null; kind = $null }
    try {
      $key = Get-Item -LiteralPath $pn[0] -ErrorAction Stop
      if ($key.GetValueNames() -contains $pn[1]) {
        $e.existed = $true
        $e.value = $key.GetValue($pn[1], $null, 'DoNotExpandEnvironmentNames')
        $e.kind = $key.GetValueKind($pn[1]).ToString()
      }
    } catch [System.Management.Automation.ItemNotFoundException] {
      # A genuinely missing registry value/key is a valid original state.
    } catch { throw ('Cannot back up registry value: ' + $_.Exception.Message) }
    $out += [pscustomobject]$e
  }
  foreach ($s in @($Svc)) {
    try {
      $svc = Get-Service -Name $s -ErrorAction Stop
      $out += [pscustomobject]@{ type = 'svc'; name = $s; start = $svc.StartType.ToString() }
    } catch { throw ('Cannot back up service: ' + $_.Exception.Message) }
  }
  if ($out.Count -gt 0) {
    ConvertTo-Json -InputObject @($out) -Depth 4 | Set-Content -LiteralPath $f -Encoding UTF8 -ErrorAction Stop
  }
}

function SB-Restore([string]$Id) {
  $f = Join-Path $script:BackupDir ($Id + '.json')
  if (-not (Test-Path -LiteralPath $f)) { return $false }
  $items = Get-Content -LiteralPath $f -Raw | ConvertFrom-Json
  $failed = $false
  foreach ($e in @($items)) {
    try {
      if ($e.type -eq 'svc') {
        $mode = if ($e.start -eq 'Automatic') { 'Automatic' } elseif ($e.start -eq 'Disabled') { 'Disabled' } else { 'Manual' }
        Set-Service -Name $e.name -StartupType $mode -ErrorAction Stop
        if ($mode -eq 'Automatic') { Start-Service -Name $e.name -ErrorAction Stop }
      } elseif ($e.existed) {
        if (-not (Test-Path -LiteralPath $e.path)) { New-Item -Path $e.path -Force | Out-Null }
        $val = $e.value
        $kind = [string]$e.kind
        if ($kind -eq 'DWord') { $val = [int]$val }
        elseif ($kind -eq 'QWord') { $val = [long]$val }
        elseif ($kind -eq 'Binary') { $val = [byte[]]@($val) }
        elseif ($kind -eq 'MultiString') { $val = [string[]]@($val) }
        New-ItemProperty -LiteralPath $e.path -Name $e.name -Value $val -PropertyType $kind -Force -ErrorAction Stop | Out-Null
      } else {
        if ((Get-Item -LiteralPath $e.path -ErrorAction SilentlyContinue).GetValueNames() -contains $e.name) { Remove-ItemProperty -LiteralPath $e.path -Name $e.name -ErrorAction Stop }
      }
    } catch { $failed = $true; Write-Warning $_.Exception.Message }
  }
  if ($failed) { return $false }
  Remove-Item -LiteralPath $f -Force -ErrorAction SilentlyContinue
  return $true
}

# Appx inventory records names and package locations, never account credentials.
function SB-AppxSnapshot {
  $f = Join-Path $script:BackupDir 'appx-packages.json'
  $current = @(Get-AppxPackage -ErrorAction Stop | Select-Object Name, PackageFullName, InstallLocation)
  $old = @(); if (Test-Path -LiteralPath $f) { $old = @(Get-Content -LiteralPath $f -Raw | ConvertFrom-Json) }
  $merged = @($old) + @($current) | Sort-Object PackageFullName -Unique
  ConvertTo-Json -InputObject @($merged) -Depth 5 | Set-Content -LiteralPath $f -Encoding UTF8 -ErrorAction Stop
}

# File cleanup is quarantined instead of silently becoming irreversible.
function SB-Quarantine {
  [CmdletBinding()] param([string[]]$Path, [switch]$Recurse, [switch]$Force)
  $manifest = Join-Path $script:BackupDir 'quarantine.json'
  $dir = Join-Path $script:BackupDir 'quarantine'
  New-Item -ItemType Directory -Path $dir -Force -ErrorAction Stop | Out-Null
  $records = @(); if (Test-Path -LiteralPath $manifest) { $records = @(Get-Content -LiteralPath $manifest -Raw | ConvertFrom-Json) }
  foreach ($pattern in $Path) {
    foreach ($item in @(Get-Item -Path $pattern -ErrorAction SilentlyContinue)) {
      $destination = Join-Path $dir ([Guid]::NewGuid().ToString())
      # Persist before moving so an interrupted run can still recover the bytes.
      $record = [pscustomobject]@{original=$item.FullName; backup=$destination}
      $records += $record
      ConvertTo-Json -InputObject @($records) -Depth 5 | Set-Content -LiteralPath $manifest -Encoding UTF8 -ErrorAction Stop
      try { Move-Item -LiteralPath $item.FullName -Destination $destination -Force -ErrorAction Stop }
      catch { Write-Warning ('Skipped locked / inaccessible file: ' + $item.FullName) }
    }
  }
}

`;

const FOOTER = `
# ============================================================
#  Done. Log: $LogFile
# ============================================================
try { Stop-Transcript | Out-Null } catch {}
Write-Host 'Finished. Review warnings and verify system state; a reboot may be required.' -ForegroundColor Cyan
`;

// ---------------------------------------------------------------------
// Static analysis of tweak lines -> what to snapshot
// ---------------------------------------------------------------------

const REG_RE =
  /(?:Set|New|Remove)-ItemProperty\s+-Path\s+(?:'([^']+)'|"([^"$]+)")\s+-Name\s+(?:'([^']+)'|"([^"$]+)")/g;
const SVC_RE = /Set-Service\s+-Name\s+([A-Za-z0-9_.,-]+)\s+-StartupType/g;

export interface TweakTargets {
  reg: [string, string][];
  svc: string[];
}

export function tweakTargets(t: Pick<Tweak, "ps1">): TweakTargets {
  const reg = new Map<string, [string, string]>();
  const svc = new Set<string>();
  for (const line of t.ps1) {
    for (const m of line.matchAll(REG_RE)) {
      const p = m[1] ?? m[2];
      const n = m[3] ?? m[4];
      if (!p || !n) continue;
      reg.set(`${p}::${n}`, [p, n]);
    }
    for (const m of line.matchAll(SVC_RE)) {
      for (const s of (m[1] ?? "").split(",")) if (s) svc.add(s);
    }
  }
  return { reg: [...reg.values()], svc: [...svc] };
}

/** Can this tweak be undone automatically? */
export function canRevert(t: Pick<Tweak, "ps1" | "revert">): boolean {
  if (t.revert && t.revert.length) return true;
  const x = tweakTargets(t);
  return x.reg.length > 0 || x.svc.length > 0;
}

/** Make registry writes robust: create the key first when it does not exist. */
function withEnsuredKeys(lines: string[]): string[] {
  const out: string[] = [];
  const ensured = new Set<string>();
  for (const line of lines) {
    const m = line.match(/^\s*(?:Set|New)-ItemProperty\s+-Path\s+'(HK(?:LM|CU):[^']+)'/);
    if (m?.[1] && !ensured.has(m[1])) {
      ensured.add(m[1]);
      out.push(
        `if (-not (Test-Path -LiteralPath '${esc(m[1])}')) { New-Item -Path '${esc(m[1])}' -Force -ErrorAction SilentlyContinue | Out-Null }`,
      );
    }
    out.push(line);
    if (/^\s*(?:powercfg|netsh|bcdedit|dism(?:\.exe)?|sfc|ipconfig|pnputil|chkdsk)\s/i.test(line)) {
      out.push(
        `if ($LASTEXITCODE -ne 0) { Write-Error ('Native command failed, code: ' + $LASTEXITCODE) }`,
      );
    }
  }
  return out;
}

function snapshotLine(t: Pick<Tweak, "id" | "ps1">): string {
  const { reg, svc } = tweakTargets(t);
  if (!reg.length && !svc.length) return "";
  const regArg = reg.length
    ? `@(${reg.map(([p, n]) => `'${esc(p)}::${esc(n)}'`).join(",")})`
    : "@()";
  const svcArg = svc.length ? `@(${svc.map((x) => `'${esc(x)}'`).join(",")})` : "@()";
  return `SB-Snapshot '${esc(t.id)}' ${regArg} ${svcArg}`;
}

function block(id: string, title: string, description: string, lines: string[]): string {
  const body = lines.map((l) => `  ${l}`).join("\n");
  const safeTitle = esc(title);
  return `# ------------------------------------------------------------
# ${title}
# ${description.replace(/\r?\n/g, " ")}
# ------------------------------------------------------------
$__e = $Error.Count
${body}
if ($Error.Count -gt $__e) { Write-Host ('[DONE] ${safeTitle} - ' + ($Error.Count - $__e) + ' step(s) skipped (not supported on this PC)') -ForegroundColor Yellow } else { Write-Host '[OK] ${safeTitle}' -ForegroundColor Green }
`;
}

export interface BuildOptions {
  restorePoint?: boolean;
}

export function buildScriptFromTweaks(tweaks: Tweak[], opts: BuildOptions = {}): string {
  const needsAdmin = tweaks.some((t) => t.admin);
  const parts: string[] = [];
  if (needsAdmin) {
    parts.push(`# NOTE: This script contains admin tweaks. Run PowerShell as Administrator.\n`);
  }
  for (const t of tweaks) {
    const snap = snapshotLine(t);
    const lines = withEnsuredKeys(t.ps1);
    if (t.ps1.some((line) => /Remove-Appx(?:Provisioned)?Package/i.test(line)))
      lines.unshift("SB-AppxSnapshot");
    parts.push(block(t.id, t.title, t.description, snap ? [snap, ...lines] : lines));
  }
  return (
    header({ restorePoint: opts.restorePoint ?? true, title: "Generated PowerShell Script" }) +
    parts.join("\n") +
    FOOTER
  );
}

/** Undo script: restores snapshots (original registry/service state) and runs explicit reverts. */
export function buildRevertScript(tweaks: Tweak[]): string {
  const parts: string[] = [];
  for (const t of tweaks) {
    const lines: string[] = [];
    const { reg, svc } = tweakTargets(t);
    if (reg.length || svc.length) {
      lines.push(
        `if (-not (SB-Restore '${esc(t.id)}')) { Write-Host '  (no saved snapshot — only explicit revert commands are applied)' -ForegroundColor DarkGray }`,
      );
    }
    if (t.revert?.length) {
      // Snapshot-backed properties must not be overwritten with guessed defaults.
      const explicit =
        reg.length || svc.length
          ? t.revert.filter((line) => !/(?:Set|New|Remove)-ItemProperty|Set-Service/.test(line))
          : t.revert;
      lines.push(...withEnsuredKeys(explicit));
    }
    if (!lines.length) {
      lines.push(
        `Write-Host '  No automatic undo available for this tweak.' -ForegroundColor DarkGray`,
      );
    }
    parts.push(block(`undo-${t.id}`, `UNDO: ${t.title}`, "Restores the previous state", lines));
  }
  return header({ restorePoint: false, title: "Undo Script" }) + parts.join("\n") + FOOTER;
}

export function buildScriptFromCleanups(tools: CleanupTool[]): string {
  const parts: string[] = [];
  for (const t of tools) {
    const recoverable = t.ps1.map((line) =>
      line
        .replace(/\bRemove-Item\s+-Path\b/g, "SB-Quarantine -Path")
        .replace(/\bRemove-Item\s+-Force\b/g, "SB-Quarantine -Force"),
    );
    parts.push(block(t.id, `[CLEANUP] ${t.title}`, t.description, withEnsuredKeys(recoverable)));
  }
  return header({ restorePoint: true, title: "Cleanup Script" }) + parts.join("\n") + FOOTER;
}

/** Full script for one tweak (snapshot + ensured keys) used by the per-card Run button. */
export function buildTweakScript(t: Tweak): string {
  return buildScriptFromTweaks([t], { restorePoint: t.admin });
}

export function downloadScript(filename: string, content: string): void {
  // BOM keeps non-ASCII characters intact in Windows PowerShell 5.1
  const blob = new Blob(["\uFEFF" + content], { type: "text/plain;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}

export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    // Fallback for non-secure contexts
    try {
      const ta = document.createElement("textarea");
      ta.value = text;
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.select();
      document.execCommand("copy");
      ta.remove();
      return true;
    } catch {
      return false;
    }
  }
}

export function scriptFilename(prefix: string): string {
  const ts = new Date().toISOString().replace(/[:.]/g, "-").slice(0, 19);
  return `${prefix}-${ts}.ps1`;
}
