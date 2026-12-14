// Pure logic behind the After page: what a round's replay shows, and where a finding's ring goes.
import type { MatchFile } from '../types';
import type { Finding } from '../lib/summary';

export interface ReplayEvent {
  t: number; // seconds into the round; negative = buy phase
  kind: 'setup' | 'kill' | 'plant';
  actor?: string; // player id
  victim?: string;
  x: number | null; // where it happened (setup: where the player stood; kill: the victim), null = unknown
  y: number | null;
  kx?: number | null; // killer position for the kill line
  ky?: number | null;
  text: string;
}

/** "buy" during the buy phase, else m:ss. */
export const clock = (t: number): string => (t < 0 ? 'buy' : `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`);

/** Sentinel setups (both teams), kills and the spike plant of round `n`, in time order (design doc §7.1). */
export function roundEvents(match: MatchFile, n: number): ReplayEvent[] {
  const r = match.rounds.find((x) => x.n === n);
  if (!r) return [];
  const name = (id: string) => match.players.find((p) => p.id === id)?.name ?? 'Unknown player';
  const ev: ReplayEvent[] = [];
  for (const c of r.casts) {
    if (c.category !== 'sentinel' || c.use === 'used') continue;
    ev.push({ t: c.t, kind: 'setup', actor: c.player, x: c.x, y: c.y, text: `${name(c.player)} set up ${c.ability}` });
  }
  for (const k of r.kills) {
    ev.push({ t: k.t, kind: 'kill', actor: k.killer, victim: k.victim, x: k.x, y: k.y, kx: k.kx ?? null, ky: k.ky ?? null,
      text: `${name(k.killer)} killed ${name(k.victim)}${k.weapon ? ` (${k.weapon})` : ''}` });
  }
  if (r.spike) ev.push({ t: r.spike.t, kind: 'plant', actor: r.spike.by, x: r.spike.x, y: r.spike.y, text: `${name(r.spike.by)} planted on ${r.spike.site} (${r.spike.outcome})` });
  return ev.sort((a, b) => a.t - b.t);
}

/** The ring around a finding: centre = mean of the counted points; radius = distance to the farthest one (map fractions). */
export function findingRing(points: Finding['points']): { cx: number; cy: number; r: number } {
  const c = points.filter((p) => p.counted);
  if (c.length === 0) return { cx: 0.5, cy: 0.5, r: 0 };
  const cx = c.reduce((s, p) => s + p.x, 0) / c.length;
  const cy = c.reduce((s, p) => s + p.y, 0) / c.length;
  return { cx, cy, r: Math.max(...c.map((p) => Math.hypot(p.x - cx, p.y - cy))) };
}
