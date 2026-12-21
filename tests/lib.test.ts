import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { Category, Index, MatchFile, ScoutingFile, Side, TrackRecordFile } from '../src/types';
import { DEFAULT_FILTERS, facetOptions, filterSpots, parseTimes } from '../src/lib/filters';
import { abilityMix, buildFindings, findingSentence, listRounds } from '../src/lib/summary';
import { scatterDomain, summariseTrack } from '../src/lib/track';

const load = <T,>(p: string) => JSON.parse(readFileSync(`public/data/${p}`, 'utf8')) as T;
const index = load<Index>('index.json');
const scouting = (o: string, m: string) => load<ScoutingFile>(`scouting/${o}_${m}.json`);
const CATS: Category[] = ['sentinel', 'recon', 'smoke', 'mollie', 'flash'];
const SIDES: Side[] = ['defence', 'attack'];

describe('scouting data integrity', () => {
  for (const o of index.opponents) {
    for (const m of index.maps.filter((x) => o.gamesOnMap[x.id])) { // 0-game maps are listed (disabled) but have no file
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
    for (const o of index.opponents) for (const m of index.maps.filter((x) => o.gamesOnMap[x.id])) {
      const s = scouting(o.id, m.id);
      for (const side of SIDES) for (const c of CATS) {
        expect(filterSpots(s.spots, side, { ...DEFAULT_FILTERS, category: c }, s.roster).length, `${o.id} ${m.id} ${side} ${c}`).toBeGreaterThan(0);
      }
    }
  });

  it('every option offered by a facet returns data (no dead ends)', () => {
    for (const o of index.opponents) for (const m of index.maps.filter((x) => o.gamesOnMap[x.id])) {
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
    expect(by['demo-m3'].rounds.some((r) => r.half === 3)).toBe(true);
    expect(by['demo-m4'].scoreHome).toBeLessThan(by['demo-m4'].scoreAway);
    expect(by['demo-m5'].rounds.length).toBeLessThan(24);
  });
  it('findings agree with their own marks on every demo match', () => {
    for (const m of ids.map((id) => load<MatchFile>(`matches/${id}.json`))) {
      for (const f of buildFindings(m)) {
        expect(f.rounds.length).toBeGreaterThanOrEqual(3);
        expect(f.points.filter((p) => p.counted).map((p) => p.round)).toEqual(f.rounds);
        expect(f.of).toBe(m.rounds.filter((r) => r.half === f.half).length);
        expect(f.rounds.every((r) => r <= 24)).toBe(true);
        expect(f.half === 1 || f.half === 2).toBe(true);
      }
    }
  });
  it('lists rounds in plain words', () => {
    expect(listRounds([5])).toBe('round 5');
    expect(listRounds([5, 7, 8])).toBe('rounds 5, 7 and 8');
  });
});


// A tiny hand-made match: one home Killjoy and one away player, sentinel casts at one spot.
function fixture(roundsN: number, spotRounds: number[], opts: { used?: boolean } = {}): MatchFile {
  const rounds = Array.from({ length: roundsN }, (_, i) => {
    const n = i + 1;
    const at = spotRounds.includes(n);
    return {
      n, half: (n <= 12 ? 1 : n <= 24 ? 2 : 3) as 1 | 2 | 3, homeSide: (n <= 12 ? 'attack' : 'defence') as Side, winner: 'home' as const,
      endReason: 'elimination' as const, operator: { home: null, away: null }, spike: null,
      positions: [{ player: 'h1', x: 0.2, y: 0.2, alive: true }, { player: 'a1', x: null, y: null, alive: true }],
      casts: at ? [{ player: 'h1', ability: n % 2 ? 'Alarmbot' : 'Turret', category: 'sentinel' as const, use: opts.used ? ('used' as const) : ('setup' as const), x: 0.5 + n / 1000, y: 0.4, t: -5 }]
        : [{ player: 'h1', ability: 'Alarmbot', category: 'sentinel' as const, use: 'setup' as const, x: 0.1, y: 0.8, t: -5 }],
      kills: [], firstDeath: null,
    };
  });
  return {
    id: 'fx', opponentId: 'o', mapId: 'haven', date: '2025-01-01', scoreHome: 13, scoreAway: 0,
    players: [{ id: 'h1', name: 'Xeppaa', agent: 'Killjoy', team: 'home' }, { id: 'a1', name: 'Kess', agent: 'Cypher', team: 'away' }],
    spots: [{ id: 'u-sentinel-C Lobby', name: 'Sentinel C Lobby', x: 0.5, y: 0.4 }, { id: 'u-sentinel-C Site', name: 'Sentinel C Site', x: 0.1, y: 0.8 }],
    rounds,
    timeline: { h1: rounds.map((r) => ({ round: r.n, spot: spotRounds.includes(r.n) ? 'u-sentinel-C Lobby' : 'u-sentinel-C Site', spotType: 'utility' as const, flag: null })) },
    cost: [],
  };
}

describe('buildFindings rules', () => {
  it('counts a spot used in 3 or more rounds of a half, all of those rounds', () => {
    const f = buildFindings(fixture(24, [3, 4, 5])).find((x) => x.spot === 'C Lobby')!;
    expect(f.kind).toBe('setup');
    expect(f.rounds).toEqual([3, 4, 5]);
    expect(f.of).toBe(12);
    expect(f.side).toBe('attack');
    expect(buildFindings(fixture(24, [3, 4])).find((x) => x.spot === 'C Lobby')).toBeUndefined();
  });
  it('ignores overtime', () => {
    expect(buildFindings(fixture(28, [25, 26, 27, 28])).find((x) => x.spot === 'C Lobby')).toBeUndefined();
  });
  it('words a finding plainly', () => {
    const f = buildFindings(fixture(24, [3, 4, 5, 7])).find((x) => x.spot === 'C Lobby')!;
    expect(findingSentence(f, 'Xeppaa')).toBe('Xeppaa set up at C Lobby');
    expect(abilityMix(f)).toBe('3 Alarmbot, 1 Turret');
  });
});

describe('summariseTrack', () => {
  it('computes hit rates from the findings', () => {
    const t = load<TrackRecordFile>('trackrecord.json');
    const s = summariseTrack(t);
    expect(s.total).toBe(t.matches.reduce((n, m) => n + m.findings.length, 0));
    expect(s.total).toBe(s.byLabel.habit.total + s.byLabel.standard.total + s.byLabel.too_few.total);
    for (const m of t.matches) for (const f of m.findings) expect(f.hit).toBe(Math.abs(f.actualShare - f.predictedShare) <= 0.1);
    for (const m of t.matches) for (const f of m.findings) expect(f.leagueHit).toBe(Math.abs(f.actualShare - f.leagueShare) <= 0.1);
    expect(s.leagueHits).toBe(t.matches.reduce((n, m) => n + m.findings.filter((f) => f.leagueHit).length, 0));
  });
});

describe('scatterDomain', () => {
  it('runs both axes to the largest share plus a margin, in steps of 10 points, never past 100%', () => {
    expect(scatterDomain([{ x: 0.62, y: 0.4 }])).toBe(0.7);
    expect(scatterDomain([{ x: 0.2, y: 0.95 }])).toBe(1);
    expect(scatterDomain([{ x: 0.3, y: 0.35 }])).toBe(0.4);
    expect(scatterDomain([])).toBe(0.1);
  });
});

describe('Before filters: sentinel setup/used and round counts per option', () => {
  const cast = (g: number, r: number, use?: 'setup' | 'used', player = 'Ash') =>
    ({ g, r, player, agent: 'Cypher', ability: use === 'used' ? 'Neural Theft' : 'Trapwire', time: 'buy' as const, t: -10, x: 0.5, y: 0.5, ...(use ? { use } : {}) });
  const spot = (id: string, category: Category, casts: ReturnType<typeof cast>[]) =>
    ({ id, name: id, side: 'defence' as const, category, x: 0.5, y: 0.5, label: 'standard' as const, rounds: casts.length, totalRounds: 12, leagueShare: 0.1, leagueRows: [], casts });
  const spots = [
    spot('s1', 'sentinel', [cast(1, 1, 'setup'), cast(1, 2, 'setup'), cast(1, 3, 'setup')]),
    spot('s2', 'sentinel', [cast(1, 1, 'used'), cast(1, 4, 'used')]),
    spot('m1', 'smoke', [{ ...cast(1, 6), agent: 'Omen', ability: 'Dark Cover' }]),
  ];

  it('use: setup keeps only spots with setup casts', () => {
    expect(filterSpots(spots, 'defence', { ...DEFAULT_FILTERS, use: 'setup' }).map((f) => f.spot.id)).toEqual(['s1']);
  });

  it('counts rounds per use and per category, as distinct game-rounds', () => {
    const f = facetOptions(spots, 'defence', DEFAULT_FILTERS);
    expect(f.uses).toEqual({ setup: 3, used: 2 });
    expect(f.categories.sentinel).toBe(4); // G1 R1-R4: R1 has both a setup and a used cast
    expect(f.categories.smoke).toBe(1);
  });

  it('a player filter that matches nobody leaves every count at 0', () => {
    const f = facetOptions(spots, 'defence', { ...DEFAULT_FILTERS, player: 'Nobody' });
    expect(Object.values(f.categories).every((n) => n === 0)).toBe(true);
    expect(f.uses).toEqual({ setup: 0, used: 0 });
  });
});
