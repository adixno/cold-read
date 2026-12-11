import type { MatchFile } from '../types';

export interface ReadFinding {
  playerId: string;
  playerName: string;
  agent: string;
  type: 'position' | 'utility';
  spotName: string;
  half: 1 | 2 | 3;
  usedRounds: number[]; // all rounds in the half that used this spot
  flaggedRounds: number[];
  halfRounds: number;
  text: string;
}

export function listRounds(r: number[]): string {
  if (r.length === 0) return '';
  if (r.length === 1) return `round ${r[0]}`;
  return `rounds ${r.slice(0, -1).join(', ')} and ${r[r.length - 1]}`;
}

/** Builds plain-language findings from the flags supplied in the match file. Text is always generated from data. */
export function buildFindings(match: MatchFile): ReadFinding[] {
  const spotName = new Map(match.spots.map((s) => [s.id, s.name]));
  const halfOf = new Map(match.rounds.map((r) => [r.n, r.half]));
  const out: ReadFinding[] = [];
  for (const p of match.players.filter((x) => x.team === 'home')) {
    const cells = match.timeline[p.id] ?? [];
    for (const half of [1, 2, 3] as const) {
      const inHalf = cells.filter((c) => halfOf.get(c.round) === half);
      const spots = new Set(inHalf.filter((c) => c.flag).map((c) => c.spot));
      for (const spot of spots) {
        if (!spot) continue;
        const used = inHalf.filter((c) => c.spot === spot);
        const flagged = used.filter((c) => c.flag);
        const type = flagged[0].flag!.type;
        const name = spotName.get(spot) ?? spot;
        const halfWord = half === 1 ? 'first' : half === 2 ? 'second' : 'overtime';
        const text =
          type === 'utility'
            ? `Your ${p.agent} (${p.name}) used the same sentinel spot, ${name}, in ${used.length} of ${inHalf.length} rounds of the ${halfWord} ${half === 3 ? 'period' : 'half'}. Flagged from round ${flagged[0].round} (${listRounds(flagged.map((c) => c.round))}).`
            : `Your ${p.agent} (${p.name}) stood in the same spot, ${name}, 20 s into ${used.length} of ${inHalf.length} rounds of the ${halfWord} ${half === 3 ? 'period' : 'half'}. Flagged in ${listRounds(flagged.map((c) => c.round))}.`;
        out.push({
          playerId: p.id, playerName: p.name, agent: p.agent, type, spotName: name, half,
          usedRounds: used.map((c) => c.round), flaggedRounds: flagged.map((c) => c.round), halfRounds: inHalf.length, text,
        });
      }
    }
  }
  return out.sort((a, b) => a.half - b.half || b.flaggedRounds.length - a.flaggedRounds.length);
}
