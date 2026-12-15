import { useCallback, useEffect, useRef, useState } from "react";

import { getDesktop, type DesktopStats } from "../desktop";

export interface StatSample {
  ts: number;
  cpu: number; // 0-100
  ramPct: number; // 0-100
}

/** Polls real OS stats when running inside Electron; null in a browser. */
export function useDesktopStats(intervalMs = 3000) {
  const [stats, setStats] = useState<DesktopStats | null>(null);
  const [history, setHistory] = useState<StatSample[]>([]);
  const [error, setError] = useState<string | null>(null);
  const api = getDesktop();

  const refresh = useCallback(async () => {
    if (!api) return;
    // Don't poll while the window is hidden/minimized — the optimizer must stay out of the way
    if (typeof document !== "undefined" && document.hidden) return;
    try {
      const s = await api.getStats();
      if (s.error) {
        setError(s.error);
        return;
      }
      setError(null);
      setStats(s);
      if (s.cpuLoad != null && s.ramTotalGB && s.ramFreeGB != null) {
        const cpu = s.cpuLoad;
        const ramPct = ((s.ramTotalGB - s.ramFreeGB) / s.ramTotalGB) * 100;
        setHistory((h) => [...h.slice(-119), { ts: Date.now(), cpu, ramPct }]);
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Telemetry unavailable");
    }
  }, [api]);

  useEffect(() => {
    if (!api) return;
    refresh();
    const t = setInterval(refresh, intervalMs);
    return () => clearInterval(t);
  }, [api, intervalMs, refresh]);

  return { stats, history, error, refresh, isDesktop: !!api };
}

/** Streams PowerShell output from the Electron backend. */
export function useRunScript() {
  const api = getDesktop();
  const [running, setRunning] = useState(false);
  const [output, setOutput] = useState("");
  const [done, setDone] = useState<{ ok: boolean; code?: number; elevated?: boolean } | null>(null);
  const unsub = useRef<(() => void) | null>(null);

  const run = useCallback(
    async (script: string, admin: boolean) => {
      if (!api) return { ok: false as const, error: "not-electron" as const };
      setRunning(true);
      setDone(null);
      setOutput("");
      unsub.current?.();
      unsub.current = api.onRunOutput((chunk) => setOutput((o) => (o + chunk).slice(-20000)));
      try {
        const res = await api.runScript({ script, admin });
        setDone(res);
        return res;
      } finally {
        setRunning(false);
        // keep listener a moment for trailing output
        setTimeout(() => unsub.current?.(), 800);
      }
    },
    [api],
  );

  const clear = useCallback(() => {
    setOutput("");
    setDone(null);
  }, []);

  useEffect(() => () => unsub.current?.(), []);

  return { run, running, output, done, clear, isDesktop: !!api };
}
