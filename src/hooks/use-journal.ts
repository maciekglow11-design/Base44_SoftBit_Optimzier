import { useCallback, useEffect, useState } from "react";

export interface JournalEntry {
  id: string;
  tweakId: string;
  title: string;
  category: string;
  action: "applied" | "scripted" | "reverted";
  timestamp: number;
}

const KEY = "pc-optimizer-journal-v1";
const MAX_ENTRIES = 200;

function load(): JournalEntry[] {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function useJournal() {
  const [entries, setEntries] = useState<JournalEntry[]>([]);

  const [hydrated, setHydrated] = useState(false);
  useEffect(() => {
    setEntries(load());
    setHydrated(true);
  }, []);
  useEffect(() => {
    if (!hydrated) return;
    try {
      localStorage.setItem(KEY, JSON.stringify(entries.slice(0, MAX_ENTRIES)));
    } catch {
      // storage full or unavailable — skip persisting
    }
  }, [entries, hydrated]);

  const add = useCallback((entry: Omit<JournalEntry, "id" | "timestamp">) => {
    setEntries((prev) =>
      [{ ...entry, id: crypto.randomUUID(), timestamp: Date.now() }, ...prev].slice(0, MAX_ENTRIES),
    );
  }, []);

  const clear = useCallback(() => setEntries([]), []);

  return { entries, add, clear };
}
