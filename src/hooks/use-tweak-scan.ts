import { useCallback, useEffect, useRef, useState } from "react";
import { getDesktop } from "@/lib/desktop";
import { TWEAKS } from "@/lib/optimizer/tweaks";
import { buildScanSpec, type ScanResult } from "@/lib/optimizer/tweak-state";
const SPECS = TWEAKS.map(buildScanSpec);
export function useTweakScan() {
  const [results, setResults] = useState<ScanResult[]>([]);
  const [scanning, setScanning] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [scannedAt, setScannedAt] = useState<number | null>(null);
  const lock = useRef(false);
  const refresh = useCallback(async () => {
    const api = getDesktop();
    if (!api || lock.current) return;
    lock.current = true;
    setScanning(true);
    setError(null);
    setResults([]);
    setScannedAt(null);
    try {
      const response = await api.scanTweaks(SPECS);
      if (!Array.isArray(response)) {
        setError(response.error);
        return;
      }
      setResults(response);
      setScannedAt(Date.now());
    } catch (e) {
      setError(e instanceof Error ? e.message : "Windows scan failed");
    } finally {
      lock.current = false;
      setScanning(false);
    }
  }, []);
  useEffect(() => {
    const api = getDesktop();
    if (!api) return;
    void refresh();
    const off = api.onTweaksChanged(() => void refresh());
    const focus = () => {
      if (!document.hidden) void refresh();
    };
    window.addEventListener("focus", focus);
    return () => {
      off();
      window.removeEventListener("focus", focus);
    };
  }, [refresh]);
  return { results, scanning, error, scannedAt, refresh };
}
