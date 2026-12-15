import type { Tweak } from "./tweaks";

export type TweakState = "applied" | "not-applied" | "unknown";
export interface RegistryCheck {
  path: string;
  name: string;
  value: string | number | null;
  absent: boolean;
}
export interface ServiceCheck {
  name: string;
  start: string;
}
export interface ScanSpec {
  id: string;
  registry: RegistryCheck[];
  services: ServiceCheck[];
  complete: boolean;
}
export interface ScanResult {
  id: string;
  state: TweakState;
  checked: number;
  total: number;
  detail: string;
}

// Only literal, read-verifiable writes are supported. Never execute a tweak during a scan.
export function buildScanSpec(tweak: Pick<Tweak, "id" | "ps1">): ScanSpec {
  const registry = new Map<string, RegistryCheck>();
  const services = new Map<string, ServiceCheck>();
  let complete = true;
  for (const raw of tweak.ps1) {
    const line = raw.trim();
    if (!line || line.startsWith("#")) continue;
    const write = line.match(
      /^(?:Set|New)-ItemProperty\s+-Path\s+'(HK(?:LM|CU):[^']+)'\s+-Name\s+'([^']+)'\s+-Value\s+('(?:[^']|'')*'|0x[\da-f]+|-?\d+)(?=\s|$)/i,
    );
    const remove = line.match(
      /^Remove-ItemProperty\s+-Path\s+'(HK(?:LM|CU):[^']+)'\s+-Name\s+'([^']+)'/i,
    );
    const svc = line.match(
      /^Set-Service\s+-Name\s+([\w,.-]+)\s+-StartupType\s+(Disabled|Manual|Automatic)\b/i,
    );
    if (write?.[1] && write[2] && write[3]) {
      const value = write[3].startsWith("'")
        ? write[3].slice(1, -1).replace(/''/g, "'")
        : Number(write[3]);
      registry.set(`${write[1]}::${write[2]}`, {
        path: write[1],
        name: write[2],
        value,
        absent: false,
      });
    } else if (remove?.[1] && remove[2]) {
      registry.set(`${remove[1]}::${remove[2]}`, {
        path: remove[1],
        name: remove[2],
        value: null,
        absent: true,
      });
    } else if (svc?.[1] && svc[2]) {
      for (const name of svc[1].split(",")) services.set(name, { name, start: svc[2] });
    } else if (/^New-Item\s+-Path\s+'HK(?:LM|CU):[^']+'\s+-Force\s*\|\s*Out-Null$/i.test(line)) {
      // Key creation is covered by its property check.
    } else {
      // Dynamic registry keys, runtime state, native commands and compound scripts need their own probes.
      complete = false;
    }
  }
  return {
    id: tweak.id,
    registry: [...registry.values()],
    services: [...services.values()],
    complete,
  };
}

export function classifyScan(spec: ScanSpec, checks: (boolean | null)[]): TweakState {
  const total = spec.registry.length + spec.services.length;
  if (!total || checks.length !== total || checks.some((c) => c === null)) return "unknown";
  if (checks.some((c) => c === false)) return "not-applied";
  return spec.complete ? "applied" : "unknown";
}

export function antiCheatWarning(id: string): string | null {
  if (id === "game-cpu-priority-ifeo")
    return "IFEO may trigger antivirus or Vanguard, FACEIT and EAC. Compatibility with Valorant and CS2 has not been verified. Excluded from presets.";
  if (
    ["perf-disable-vbs", "perf-disable-hyperv", "game-mitigations-off", "extreme-fps"].includes(id)
  )
    return "Disabling VBS/HVCI or CPU protections reduces security and may prevent Vanguard, FACEIT or EAC games from starting. Valorant and CS2 compatibility is unverified.";
  return null;
}
