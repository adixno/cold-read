import type { Category, Side, Spot, SpotCast, TimeBucket } from '../types';
import { TIME_BUCKETS } from '../types';

export interface Filters {
  category: Category | 'all';
  time: TimeBucket[]; // empty = all
  player: string; // 'all' or name
  agent: string;
  ability: string;
}

export const DEFAULT_FILTERS: Filters = { category: 'sentinel', time: [], player: 'all', agent: 'all', ability: 'all' };

export type Roster = { name: string; agent: string }[];

export interface FilteredSpot {
  spot: Spot;
  casts: SpotCast[]; // casts that survive the filters: the rounds behind the spot
  rounds: number;
  share: number;
  leagueShare: number;
}

const allTimes = () => new Set<TimeBucket>(TIME_BUCKETS.map((b) => b.id));

function castOk(c: SpotCast, f: Filters, skip?: 'player' | 'agent' | 'ability' | 'time'): boolean {
  if (skip !== 'time' && f.time.length && !f.time.includes(c.time)) return false;
  if (skip !== 'player' && f.player !== 'all' && c.player !== f.player) return false;
  if (skip !== 'agent' && f.agent !== 'all' && c.agent !== f.agent) return false;
  if (skip !== 'ability' && f.ability !== 'all' && c.ability !== f.ability) return false;
  return true;
}

export function filterSpots(spots: Spot[], side: Side, f: Filters, roster: Roster = []): FilteredSpot[] {
  const timeSet = f.time.length ? new Set(f.time) : allTimes();
  const playerAgent = f.player !== 'all' ? roster.find((p) => p.name === f.player)?.agent : undefined;
  const out: FilteredSpot[] = [];
  for (const spot of spots) {
    if (spot.side !== side) continue;
    if (f.category !== 'all' && spot.category !== f.category) continue;
    const casts = spot.casts.filter((c) => castOk(c, f));
    if (casts.length === 0) continue;
    let league = 0;
    for (const r of spot.leagueRows) {
      if (!timeSet.has(r.time)) continue;
      if (f.agent !== 'all' && r.agent !== f.agent) continue;
      if (f.player !== 'all' && r.agent !== playerAgent) continue;
      if (f.ability !== 'all' && r.ability !== f.ability) continue;
      league += r.share;
    }
    out.push({ spot, casts, rounds: casts.length, share: spot.totalRounds ? casts.length / spot.totalRounds : 0, leagueShare: league });
  }
  return out;
}

export interface Facet {
  value: string;
  count: number;
}
export interface FacetOptions {
  players: Facet[];
  agents: Facet[];
  abilities: Facet[];
  times: Record<TimeBucket, number>;
}

/** Options for each filter, counted against the OTHER filters, so every choice offered returns data. */
export function facetOptions(spots: Spot[], side: Side, f: Filters): FacetOptions {
  const pool = spots.filter((s) => s.side === side && (f.category === 'all' || s.category === f.category));
  const count = (skip: 'player' | 'agent' | 'ability', key: 'player' | 'agent' | 'ability'): Facet[] => {
    const m = new Map<string, number>();
    for (const s of pool) for (const c of s.casts) if (castOk(c, f, skip)) m.set(c[key], (m.get(c[key]) ?? 0) + 1);
    return [...m.entries()].map(([value, count]) => ({ value, count })).sort((a, b) => a.value.localeCompare(b.value));
  };
  const times = Object.fromEntries(TIME_BUCKETS.map((b) => [b.id, 0])) as Record<TimeBucket, number>;
  for (const s of pool) for (const c of s.casts) if (castOk(c, f, 'time')) times[c.time]++;
  return { players: count('player', 'player'), agents: count('agent', 'agent'), abilities: count('ability', 'ability'), times };
}

const ORDER = { habit: 0, standard: 1, too_few: 2 } as const;
export function sortByImportance(a: FilteredSpot, b: FilteredSpot): number {
  return ORDER[a.spot.label] - ORDER[b.spot.label] || b.rounds - a.rounds;
}

export function parseTimes(raw: string | null): TimeBucket[] {
  if (!raw) return [];
  const valid = new Set(TIME_BUCKETS.map((b) => b.id as string));
  return raw.split(',').filter((t) => valid.has(t)) as TimeBucket[];
}

/** Casts per round in each time bucket for the filtered spots, opponent vs league. */
export function timeProfile(filtered: FilteredSpot[], totalRounds: number, f: Filters, roster: Roster) {
  const playerAgent = f.player !== 'all' ? roster.find((p) => p.name === f.player)?.agent : undefined;
  return TIME_BUCKETS.map((b) => {
    let opp = 0;
    let league = 0;
    for (const fs of filtered) {
      opp += fs.casts.filter((c) => c.time === b.id).length;
      for (const r of fs.spot.leagueRows) {
        if (r.time !== b.id) continue;
        if (f.agent !== 'all' && r.agent !== f.agent) continue;
        if (f.player !== 'all' && r.agent !== playerAgent) continue;
        if (f.ability !== 'all' && r.ability !== f.ability) continue;
        league += r.share;
      }
    }
    return { bucket: b, opp: totalRounds ? opp / totalRounds : 0, league };
  });
}
