import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { Category, Index, MatchFile, ScoutingFile, Side, TrackRecordFile } from '../src/types';
import { DEFAULT_FILTERS, facetOptions, filterSpots, parseTimes } from '../src/lib/filters';
import { buildFindings, listRounds } from '../src/lib/summary';
import { summariseTrack } from '../src/lib/track';

const load = <T,>(p: string) => JSON.parse(readFileSync(`public/data/${p}`, 'utf8')) as T;
const index = load<Index>('index.json');
const scouting = (o: string, m: string) => load<ScoutingFile>(`scouting/${o}_${m}.json`);
const CATS: Category[] = ['sentinel', 'recon', 'smoke', 'mollie', 'flash'];
const SIDES: Side[] = ['defence', 'attack'];

describe('scouting data integrity', () => {
  for (const o of index.opponents) {
    for (const m of index.maps) {
      it(`${o.id}/${m.id}: rounds, shares and labels are consistent`, () => {
        const s = scouting(o.id, m.id);
        expect(s.gamesOnMap).toBe(o.gamesOnMap[m.id]);
        for (const spot of s.spots) {
          expect(spot.rounds).toBe(spot.casts.length);
          expect(new Set(spot.casts.map((c) => `${c.g}-${c.r}`)).size).toBe(spot.casts.length);
          expect(spot.leagueShare).toBeCloseTo(spot.leagueRows.reduce((a, r) => a + r.share, 0), 3);
          if (s.rule.minRounds === null) expect(spot.label).toBe('too_few');
          if (spot.label !== 'too_few') expect(spot.rounds).toBeGreaterThanOrEqual(s.rule.minRounds!);
        }
      });
    }
  }
});

describe('filter coverage', () => {
  it('every side x category has spots on every map', () => {
    for (const o of index.opponents) for (const m of index.maps) {
      const s = scouting(o.id, m.id);
      for (const side of SIDES) for (const c of CATS) {
        expect(filterSpots(s.spots, side, { ...DEFAULT_FILTERS, category: c }, s.roster).length, `${o.id} ${m.id} ${side} ${c}`).toBeGreaterThan(0);
      }
    }
  });

  it('every option offered by a facet returns data (no dead ends)', () => {
    for (const o of index.opponents) for (const m of index.maps) {
      const s = scouting(o.id, m.id);
      for (const side of SIDES) for (const category of [...CATS, 'all' as const]) {
        const base = { ...DEFAULT_FILTERS, category };
        const f = facetOptions(s.spots, side, base);
        for (const p of f.players) expect(filterSpots(s.spots, side, { ...base, player: p.value }, s.roster).length).toBeGreaterThan(0);
        for (const a of f.agents) expect(filterSpots(s.spots, side, { ...base, agent: a.value }, s.roster).length).toBeGreaterThan(0);
        for (const a of f.abilities) expect(filterSpots(s.spots, side, { ...base, ability: a.value }, s.roster).length).toBeGreaterThan(0);
        for (const [t, n] of Object.entries(f.times)) {
          if (n > 0) expect(filterSpots(s.spots, side, { ...base, time: [t as never] }, s.roster).length).toBeGreaterThan(0);
        }
      }
    }
  });

  it('time filter narrows rounds and league share', () => {
    const s = scouting('alpha', 'haven');
    const all = filterSpots(s.spots, 'defence', DEFAULT_FILTERS, s.roster);
    const early = filterSpots(s.spots, 'defence', { ...DEFAULT_FILTERS, time: ['buy'] }, s.roster);
    for (const e of early) {
      const a = all.find((x) => x.spot.id === e.spot.id)!;
      expect(e.rounds).toBeLessThanOrEqual(a.rounds);
      expect(e.leagueShare).toBeLessThan(a.leagueShare);
    }
  });

  it('player filter slices the league by that player\u2019s agent', () => {
    const s = scouting('alpha', 'haven');
    const all = filterSpots(s.spots, 'defence', DEFAULT_FILTERS, s.roster);
    const nova = filterSpots(s.spots, 'defence', { ...DEFAULT_FILTERS, player: 'Nova' }, s.roster); // Cypher
    expect(nova.length).toBeGreaterThan(0);
    for (const n of nova) expect(n.leagueShare).toBeLessThan(all.find((x) => x.spot.id === n.spot.id)!.leagueShare);
  });

  it('a player with no casts in a category gives an empty result, not an error', () => {
    const s = scouting('alpha', 'haven');
    expect(filterSpots(s.spots, 'defence', { ...DEFAULT_FILTERS, player: 'Tarn' }, s.roster)).toEqual([]);
  });

  it('parses time params safely', () => {
    expect(parseTimes('buy,nonsense,t40p')).toEqual(['buy', 't40p']);
    expect(parseTimes(null)).toEqual([]);
  });
});

describe('matches', () => {
  const ids = readdirSync('public/data/matches').map((f) => f.replace('.json', ''));
  it('index lists every match file', () => {
    expect(index.matches.map((m) => m.id).sort()).toEqual(ids.sort());
  });
  it('scores match round winners and flags follow the 3+ prior uses rule', () => {
    for (const id of ids) {
      const m = load<MatchFile>(`matches/${id}.json`);
      expect(m.rounds.filter((r) => r.winner === 'home').length).toBe(m.scoreHome);
      expect(m.rounds.length).toBe(m.scoreHome + m.scoreAway);
      const halfOf = new Map(m.rounds.map((r) => [r.n, r.half]));
      for (const cells of Object.values(m.timeline)) {
        for (const half of [1, 2, 3]) {
          const counts: Record<string, number> = {};
          for (const c of cells.filter((x) => halfOf.get(x.round) === half)) {
            const prior = counts[c.spot!] ?? 0;
            counts[c.spot!] = prior + 1;
            expect(!!c.flag).toBe(prior >= 3);
            if (c.flag) expect(c.flag.nth).toBe(prior + 1);
          }
        }
      }
    }
  });
  it('covers the use cases: clean, flagged, overtime, loss, short', () => {
    const by = Object.fromEntries(ids.map((id) => [id, load<MatchFile>(`matches/${id}.json`)]));
    expect(buildFindings(by['demo-m2'])).toEqual([]);
    expect(buildFindings(by['demo-m1']).length).toBe(3);
    expect(by['demo-m3'].rounds.some((r) => r.half === 3)).toBe(true);
    expect(by['demo-m4'].scoreHome).toBeLessThan(by['demo-m4'].scoreAway);
    expect(by['demo-m5'].rounds.length).toBeLessThan(24);
  });
  it('describes the flagged reuse in match 1', () => {
    const ash = buildFindings(load<MatchFile>('matches/demo-m1.json')).find((x) => x.playerName === 'Ash')!;
    expect(ash.type).toBe('utility');
    expect(ash.half).toBe(2);
    expect(ash.flaggedRounds).toEqual([16, 17, 19]);
    expect(ash.text).toContain('6 of 12 rounds');
  });
  it('lists rounds in plain words', () => {
    expect(listRounds([5])).toBe('round 5');
    expect(listRounds([5, 7, 8])).toBe('rounds 5, 7 and 8');
  });
});

describe('summariseTrack', () => {
  it('computes hit rates from the findings', () => {
    const t = load<TrackRecordFile>('trackrecord.json');
    const s = summariseTrack(t);
    expect(s.total).toBe(t.matches.reduce((n, m) => n + m.findings.length, 0));
    expect(s.total).toBe(s.byLabel.habit.total + s.byLabel.standard.total + s.byLabel.too_few.total);
    for (const m of t.matches) for (const f of m.findings) expect(f.hit).toBe(Math.abs(f.actualShare - f.predictedShare) <= 0.1);
  });
});
