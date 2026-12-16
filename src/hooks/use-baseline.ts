import { useCallback, useEffect, useState } from "react";

import type { Snapshot } from "@/lib/optimizer/baseline";

const KEY = "pc-optimizer-baseline-v1";

function load(): Snapshot | null {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed.ts === "number" ? (parsed as Snapshot) : null;
  } catch {
    return null;
  }
}

/** The saved "before" reading used by the before/after comparison. */
export function useBaseline() {
  const [baseline, setBaseline] = useState<Snapshot | null>(null);

  useEffect(() => {
    setBaseline(load());
  }, []);

  const save = useCallback((snapshot: Snapshot) => {
    setBaseline(snapshot);
    try {
      localStorage.setItem(KEY, JSON.stringify(snapshot));
    } catch {
      // storage unavailable — the reading still works for this session
    }
  }, []);

  const clear = useCallback(() => {
    setBaseline(null);
    try {
      localStorage.removeItem(KEY);
    } catch {
      // ignore
    }
  }, []);

  return { baseline, save, clear };
}
