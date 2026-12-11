import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import { useLocation } from 'react-router-dom';
import type { Index } from '../types';

const ROOT = import.meta.env.BASE_URL;
const DEMO_BASE = `${ROOT}data/`;
const LOCAL_BASE = `${ROOT}local/`;
const KEY = 'coldread-data';
/** Which data set is live: 'local' (derived from the GRID clone, served by the dev/preview server) or 'demo'. */
let dataBase = DEMO_BASE;
/** URL of a file in the live data set (demo or local). */
export const dataUrl = (path: string) => dataBase + path;
export const dataMode = (): 'local' | 'demo' => (dataBase === LOCAL_BASE ? 'local' : 'demo');
export function setDataMode(m: 'local' | 'demo' | null) {
  if (m) sessionStorage.setItem(KEY, m); else sessionStorage.removeItem(KEY);
  window.location.reload();
}

export interface Loaded<T> {
  data: T | undefined;
  error: string | undefined;
  loading: boolean;
  retry: () => void;
}

/** Fetches a JSON file from public/data. ?state=loading|error|empty lets the demo trigger each state. */
export function useJson<T>(path: string | null, allowForcedState = true): Loaded<T> {
  const { search } = useLocation();
  const forced = allowForcedState ? new URLSearchParams(search).get('state') : null;
  const [data, setData] = useState<T>();
  const [error, setError] = useState<string>();
  const [loading, setLoading] = useState(true);
  const [tick, setTick] = useState(0);
  const retry = useCallback(() => setTick((t) => t + 1), []);

  useEffect(() => {
    if (path === null) return;
    let cancelled = false;
    setLoading(true);
    setError(undefined);
    if (forced === 'loading') return; // stays loading on purpose
    if (forced === 'error') {
      setLoading(false);
      setError('Simulated error (?state=error). Could not load data.');
      return;
    }
    fetch(dataBase + path)
      .then((r) => {
        if (!r.ok) throw new Error(`${r.status} ${r.statusText} (${path})`);
        return r.json() as Promise<T>;
      })
      .then((d) => {
        if (cancelled) return;
        setData(d);
        setLoading(false);
      })
      .catch((e: Error) => {
        if (cancelled) return;
        setError(e.message);
        setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [path, forced, tick]);

  return { data: path === null ? undefined : data, error, loading, retry };
}

const IndexCtx = createContext<Index | null>(null);
export const useIndex = () => {
  const v = useContext(IndexCtx);
  if (!v) throw new Error('Index not loaded');
  return v;
};
export const IndexProvider = IndexCtx.Provider;

/** Looks for locally derived data first (unless the user switched to demo data), then falls back to the demo files. */
async function probeLocal(): Promise<void> {
  const q = new URLSearchParams(window.location.search).get('data');
  if (q === 'demo' || q === 'local') sessionStorage.setItem(KEY, q);
  if (sessionStorage.getItem(KEY) === 'demo') return;
  try {
    const r = await fetch(`${LOCAL_BASE}index.json`);
    if (r.ok) { await r.clone().json(); dataBase = LOCAL_BASE; }
  } catch { /* no local data: stay on demo */ }
}

export function IndexLoader({ children, fallback }: { children: (i: Index) => ReactNode; fallback: (s: Loaded<Index>) => ReactNode }) {
  const [ready, setReady] = useState(false);
  useEffect(() => { void probeLocal().then(() => setReady(true)); }, []);
  const s = useJson<Index>(ready ? 'index.json' : null, false);
  if (!ready) return <>{fallback({ data: undefined, error: undefined, loading: true, retry: () => undefined })}</>;
  if (!s.data) return <>{fallback(s)}</>;
  return <IndexProvider value={s.data}>{children(s.data)}</IndexProvider>;
}

export function useForcedEmpty(): boolean {
  const { search } = useLocation();
  return new URLSearchParams(search).get('state') === 'empty';
}

export function useCostEnabled(index: Index): boolean {
  const { search } = useLocation();
  return index.features.costTest.enabled || new URLSearchParams(search).get('cost') === '1';
}
