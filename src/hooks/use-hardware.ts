import { useEffect, useMemo, useState } from "react";

import { getDesktop, type DesktopStats } from "@/lib/desktop";
import { useSystemInfo } from "@/lib/optimizer/system";
import { buildHardwareProfile, type HardwareProfile } from "@/lib/optimizer/tweak-match";

/**
 * Best available hardware picture: the desktop app reports the real GPU and
 * battery, the browser only a WebGL renderer string. Missing data is kept as
 * "unknown" so no tweak is hidden because detection failed.
 */
export function useHardware(): HardwareProfile {
  const { info } = useSystemInfo();
  const [stats, setStats] = useState<DesktopStats | null>(null);

  useEffect(() => {
    const api = getDesktop();
    if (!api) return;
    let alive = true;
    api
      .getStats()
      .then((s) => {
        if (alive) setStats(s);
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, []);

  return useMemo(
    () =>
      buildHardwareProfile({
        gpuName: stats?.gpuName ?? null,
        gpuRenderer: info?.gpuRenderer ?? null,
        hasBattery: stats?.battery ? true : (info?.battery.supported ?? false),
        os: stats?.osCaption ?? info?.os ?? null,
        ramGB: stats?.ramTotalGB ?? info?.deviceMemoryGB ?? null,
        cores: stats?.cpuThreads ?? info?.hardwareConcurrency ?? 0,
      }),
    [info, stats],
  );
}
