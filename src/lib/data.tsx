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

// One fetch per file for the whole visit: pages, prefetches and the index probe share it, and a page whose file is
// already here draws with its data on the first render (no skeleton flash when you come back to a tab).
const pending = new Map<string, Promise<unknown>>();
const done = new Map<string, unknown>();
function loadJson<T>(url: string, label: string, priority: 'high' | 'low' | 'auto' = 'auto'): Promise<T> {
  let p = pending.get(url);
  if (!p) {
    p = fetch(url, { priority } as RequestInit)
      .then((r) => {
        if (!r.ok) throw new Error(`${r.status} ${r.statusText} (${label})`);
        return r.json();
      })
      .then((d) => { done.set(url, d); return d; }, (e) => { pending.delete(url); throw e; }); // a failed file can be retried
    pending.set(url, p);
  }
  return p as Promise<T>;
}

/** Starts loading a data file the user is likely to open next, at low priority so it never slows what is on screen. */
export function prefetchJson(path: string) {
  void loadJson(dataBase + path, path, 'low').catch(() => undefined);
}

/** Fetches a JSON file from the live data set. ?state=loading|error|empty lets the demo trigger each state. */
export function useJson<T>(path: string | null, allowForcedState = true): Loaded<T> {
  const { search } = useLocation();
  const forced = allowForcedState ? new URLSearchParams(search).get('state') : null;
  const url = path === null ? null : dataBase + path;
  const cached = url !== null && forced !== 'loading' && forced !== 'error' ? (done.get(url) as T | undefined) : undefined;
  const [data, setData] = useState<T | undefined>(cached);
  const [error, setError] = useState<string>();
  const [loading, setLoading] = useState(cached === undefined);
  const [tick, setTick] = useState(0);
  const retry = useCallback(() => setTick((t) => t + 1), []);

  useEffect(() => {
    if (url === null || path === null) return;
    let cancelled = false;
    setError(undefined);
    if (forced === 'loading') { setLoading(true); return; } // stays loading on purpose
    if (forced === 'error') {
      setLoading(false);
      setError('Simulated error (?state=error). Could not load data.');
      return;
    }
    if (done.has(url)) { setData(done.get(url) as T); setLoading(false); return; }
    setLoading(true);
    loadJson<T>(url, path)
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
  }, [url, path, forced, tick]);

  if (path === null) return { data: undefined, error, loading, retry };
  if (cached !== undefined) return { data: cached, error: undefined, loading: false, retry };
  return { data, error, loading, retry };
}

const IndexCtx = createContext<Index | null>(null);
export const useIndex = () => {
  const v = useContext(IndexCtx);
  if (!v) throw new Error('Index not loaded');
  return v;
};
export const IndexProvider = IndexCtx.Provider;

/** Looks for locally derived data first (unless the user switched to demo data), then falls back to the demo files.
    Starts as soon as this module runs, not after React's first render, and its file becomes the index (one fetch). */
async function probeLocal(): Promise<void> {
  const q = new URLSearchParams(window.location.search).get('data');
  if (q === 'demo' || q === 'local') sessionStorage.setItem(KEY, q);
  if (sessionStorage.getItem(KEY) === 'demo') return;
  try {
    await loadJson(`${LOCAL_BASE}index.json`, 'index.json', 'high');
    dataBase = LOCAL_BASE;
  } catch { /* no local data: stay on demo */ }
}
const probed = typeof window === 'undefined' ? Promise.resolve() : probeLocal();

export function IndexLoader({ children, fallback }: { children: (i: Index) => ReactNode; fallback: (s: Loaded<Index>) => ReactNode }) {
  const [ready, setReady] = useState(false);
  useEffect(() => { void probed.then(() => setReady(true)); }, []);
  const s = useJson<Index>(ready ? 'index.json' : null, false);
  if (!ready) return <>{fallback({ data: undefined, error: undefined, loading: true, retry: () => undefined })}</>;
  if (!s.data) return <>{fallback(s)}</>;
  return <IndexProvider value={s.data}>{children(s.data)}</IndexProvider>;
}

export function useForcedEmpty(): boolean {
  const { search } = useLocation();
  return new URLSearchParams(search).get('state') === 'empty';
}

