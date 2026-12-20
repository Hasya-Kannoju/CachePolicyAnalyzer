import { createContext, useContext, useMemo, useState, useCallback } from 'react';

const Ctx = createContext(null);
const LATEST_KEY = 'newswire-latest';
const HISTORY_KEY = 'newswire-history';
const HISTORY_LIMIT = 30;

function read(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

function write(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* Storage can be full or blocked; the app keeps working from memory. */
  }
}

/** Step arrays are large, so saved copies keep only the summary numbers. */
export function stripSteps(data) {
  if (!data?.results) return data;
  const results = {};
  for (const [policy, result] of Object.entries(data.results)) {
    const { steps, ...rest } = result;
    results[policy] = { ...rest, hasSteps: Array.isArray(steps) && steps.length > 0 };
  }
  return { ...data, results };
}

const slim = (record) => ({ ...record, data: stripSteps(record.data) });

export function SimulationProvider({ children }) {
  const [latest, setLatest] = useState(() => {
    const saved = read(LATEST_KEY, null);
    return saved?.data ? slim(saved) : null;
  });
  const [history, setHistory] = useState(() =>
    read(HISTORY_KEY, []).filter((h) => h?.data).map(slim)
  );

  const save = useCallback((record) => {
    const slimmed = slim(record);
    setLatest(record); // the live copy keeps step data for the replay
    write(LATEST_KEY, slimmed);
    setHistory((old) => {
      const next = [{ id: Date.now(), savedAt: new Date().toISOString(), ...slimmed }, ...old].slice(0, HISTORY_LIMIT);
      write(HISTORY_KEY, next);
      return next;
    });
  }, []);

  // Put step data back onto the latest run after it was fetched again by runId.
  const hydrate = useCallback((full) => {
    setLatest((current) => (current && current.data?.runId === full.runId ? { ...current, data: full } : current));
  }, []);

  const clear = useCallback(() => {
    setLatest(null);
    setHistory([]);
    try {
      localStorage.removeItem(LATEST_KEY);
      localStorage.removeItem(HISTORY_KEY);
    } catch {
      /* ignore */
    }
  }, []);

  const value = useMemo(() => ({ latest, history, save, hydrate, clear }), [latest, history, save, hydrate, clear]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export const useSimulation = () => useContext(Ctx);
