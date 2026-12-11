import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import { useLocation } from 'react-router-dom';
import type { Index } from '../types';

const BASE = `${import.meta.env.BASE_URL}data/`;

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
    fetch(BASE + path)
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

export function IndexLoader({ children, fallback }: { children: (i: Index) => ReactNode; fallback: (s: Loaded<Index>) => ReactNode }) {
  const s = useJson<Index>('index.json', false);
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
