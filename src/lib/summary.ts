import type { MatchFile, RoundCast, Side } from '../types';

/** One readable habit: the same setup or standing spot in 3 or more rounds of a regulation half (design doc §8.3). */
export interface Finding {
  player: string; // player id
  kind: 'setup' | 'position';
  spot: string; // callout name, e.g. "C Lobby"
  half: 1 | 2;
  side: Side;
  rounds: number[]; // rounds counted (>= 3), ascending
  of: number; // rounds played in that half
  abilities: [string, number][]; // setups only: ability and how many counted rounds used it, most first
  /** Every round of the half where the player's spot is known. Counted rounds are the ones in `rounds`. */
  points: { round: number; x: number; y: number; counted: boolean; ability?: string; t: number }[];
}

export const MIN_ROUNDS = 3;

const isSetup = (c: RoundCast, player: string) => c.player === player && c.category === 'sentinel' && c.use !== 'used';
const spotLabel = (name: string) => name.replace(/^(Sentinel|Position) /, '');

export function listRounds(r: number[]): string {
  if (r.length === 0) return '';
  if (r.length === 1) return `round ${r[0]}`;
  return `rounds ${r.slice(0, -1).join(', ')} and ${r[r.length - 1]}`;
}

/** Findings for the home team, computed from the timeline and each round's casts and positions. Overtime is ignored. */
export function buildFindings(match: MatchFile): Finding[] {
  const spots = new Map(match.spots.map((s) => [s.id, s]));
  const out: Finding[] = [];
  for (const p of match.players.filter((x) => x.team === 'home')) {
    const cells = match.timeline[p.id] ?? [];
    for (const half of [1, 2] as const) {
      const inHalf = match.rounds.filter((r) => r.half === half);
      if (inHalf.length === 0) continue;
      const bySpot = new Map<string, { type: 'utility' | 'position'; rounds: number[] }>();
      for (const c of cells) {
        if (!c.spot || !c.spotType || !inHalf.some((r) => r.n === c.round)) continue;
        const e = bySpot.get(c.spot) ?? { type: c.spotType, rounds: [] };
        e.rounds.push(c.round);
        bySpot.set(c.spot, e);
      }
      for (const [spotId, e] of bySpot) {
        if (e.rounds.length < MIN_ROUNDS) continue;
        const def = spots.get(spotId);
        const kind = e.type === 'utility' ? 'setup' : 'position';
        const counted = new Set(e.rounds);
        const points: Finding['points'] = [];
        for (const r of inHalf) {
          const isCounted = counted.has(r.n);
          const setups = r.casts.filter((c) => isSetup(c, p.id));
          let pt: { x: number; y: number; t: number; ability?: string } | null = null;
          if (kind === 'setup' && setups.length) {
            // counted round: the setup nearest the spot; other rounds: the round's first setup
            const c = isCounted && def
              ? setups.reduce((a, b) => ((a.x - def.x) ** 2 + (a.y - def.y) ** 2 <= (b.x - def.x) ** 2 + (b.y - def.y) ** 2 ? a : b))
              : setups.reduce((a, b) => (a.t <= b.t ? a : b));
            pt = { x: c.x, y: c.y, t: c.t, ability: c.ability };
          } else {
            const pos = r.positions.find((q) => q.player === p.id);
            if (pos && pos.x !== null && pos.y !== null) pt = { x: pos.x, y: pos.y, t: 20 };
          }
          if (pt) points.push({ round: r.n, counted: isCounted, ...pt });
        }
        const mix = new Map<string, number>();
        for (const q of points) if (q.counted && q.ability) mix.set(q.ability, (mix.get(q.ability) ?? 0) + 1);
        out.push({
          player: p.id, kind, spot: spotLabel(def?.name ?? spotId), half, side: inHalf[0].homeSide,
          rounds: [...e.rounds].sort((a, b) => a - b), of: inHalf.length,
          abilities: [...mix].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])),
          points,
        });
      }
    }
  }
  return out.sort((a, b) => (a.kind === b.kind ? 0 : a.kind === 'setup' ? -1 : 1) || b.rounds.length - a.rounds.length || a.half - b.half);
}

/** "Xeppaa set up at C Lobby" or "Xeppaa held C Lobby". */
export function findingSentence(f: Finding, playerName: string): string {
  return f.kind === 'setup' ? `${playerName} set up at ${f.spot}` : `${playerName} held ${f.spot}`;
}

/** "6 Alarmbot, 2 Turret" (setups only; empty for standing spots). */
export function abilityMix(f: Finding): string {
  return f.abilities.map(([a, n]) => `${n} ${a}`).join(', ');
}
