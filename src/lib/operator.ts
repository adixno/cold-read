import type { OperatorHold } from '../types';

export type Window = OperatorHold['time'];
export const WINDOWS: { id: Window; label: string; words: string }[] = [
  { id: 't0_20', label: '0–20 s', words: 'in the first 20 seconds' },
  { id: 't20_40', label: '20–40 s', words: 'from 20 to 40 seconds' },
  { id: 't40p', label: '40 s+', words: 'after 40 seconds' },
];
export const MIN_OP_ROUNDS = 8; // the same minimum as a habit label with 5+ games

export interface HoldTable {
  player: string;
  totals: Record<Window, number>; // rounds with a recorded position in each window
  spots: { spot: string; n: Record<Window, number> }[]; // most rounds first
}

const zero = (): Record<Window, number> => ({ t0_20: 0, t20_40: 0, t40p: 0 });

/** Players by Operator rounds, most first. */
export function holders(holds: OperatorHold[]): { player: string; rounds: number }[] {
  const by = new Map<string, Set<string>>();
  for (const h of holds) by.set(h.player, (by.get(h.player) ?? new Set()).add(`${h.g}-${h.r}`));
  return [...by].map(([player, r]) => ({ player, rounds: r.size })).sort((a, b) => b.rounds - a.rounds);
}

/** Where one player held it, by callout and time window; the main holder unless a player is named. */
export function holdTable(holds: OperatorHold[], player = holders(holds)[0]?.player): HoldTable | null {
  const own = holds.filter((h) => h.player === player);
  if (!player || own.length === 0) return null;
  const totals = zero();
  const spots = new Map<string, Record<Window, number>>();
  for (const h of own) {
    totals[h.time]++;
    const n = spots.get(h.spot) ?? zero();
    n[h.time]++;
    spots.set(h.spot, n);
  }
  const sum = (n: Record<Window, number>) => n.t0_20 + n.t20_40 + n.t40p;
  return { player, totals, spots: [...spots].map(([spot, n]) => ({ spot, n })).sort((a, b) => sum(b.n) - sum(a.n)) };
}

/** "Sable held it at A Long in 12 of 20 rounds on defence in the first 20 seconds.", or null with nothing to count. */
export function holdSentence(t: HoldTable | null, w: Window, where: string): string | null {
  if (!t || t.totals[w] === 0) return null;
  const top = t.spots.reduce((a, b) => (b.n[w] > a.n[w] ? b : a));
  const total = t.totals[w];
  return `${t.player} held it at ${top.spot} in ${top.n[w]} of ${total} ${total === 1 ? 'round' : 'rounds'} ${where} ${WINDOWS.find((x) => x.id === w)!.words}.${total < MIN_OP_ROUNDS ? ' Too few rounds to call it a tendency.' : ''}`;
}
