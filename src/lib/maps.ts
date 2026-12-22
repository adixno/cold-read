import type { Index } from '../types';

/** The map to show: the requested one if the opponent has earlier games on it, otherwise the map they played most. */
export function effectiveMap(index: Index, oppId: string, requested?: string | null): string {
  const opp = index.opponents.find((o) => o.id === oppId) ?? index.opponents[0]!;
  if (requested === 'all') return 'all';
  if (requested && (opp.gamesOnMap[requested] ?? 0) > 0) return requested;
  let best = index.maps[0]!.id;
  let n = -1;
  for (const m of index.maps) {
    const c = opp.gamesOnMap[m.id] ?? 0;
    if (c > n) { n = c; best = m.id; }
  }
  return best;
}

/** The reviewed match with the latest date (index order is not date order). */
export const lastMatch = (index: Index) => [...index.matches].sort((a, b) => b.date.localeCompare(a.date))[0];
