import { describe, expect, it } from 'vitest';
import type { MatchFile } from '../src/types';
import { clock, roundEvents, findingRing } from '../src/after/model';

const match = {
  players: [
    { id: 'h1', name: 'Xeppaa', agent: 'Killjoy', team: 'home' },
    { id: 'a1', name: 'Kess', agent: 'Cypher', team: 'away' },
  ],
  rounds: [{
    n: 3, half: 1, homeSide: 'attack', winner: 'home', endReason: 'detonated', operator: { home: null, away: null },
    spike: { site: 'C', by: 'h1', t: 23.3, x: 0.4, y: 0.8, outcome: 'detonated' },
    positions: [],
    casts: [
      { player: 'h1', ability: 'Turret', category: 'sentinel', use: 'setup', x: 0.7, y: 0.75, t: -23.4 },
      { player: 'a1', ability: 'Trapwire', category: 'sentinel', use: 'setup', x: 0.3, y: 0.6, t: -30 },
      { player: 'h1', ability: 'Lockdown', category: 'sentinel', use: 'used', x: 0.5, y: 0.5, t: 60 },
      { player: 'a1', ability: 'Recon Bolt', category: 'recon', x: 0.2, y: 0.2, t: 5 },
    ],
    kills: [{ killer: 'h1', victim: 'a1', x: null, y: null, kx: 0.6, ky: 0.6, t: 14.1, weapon: 'Bulldog' }],
    firstDeath: 'a1',
  }],
} as unknown as MatchFile;

describe('roundEvents', () => {
  const ev = roundEvents(match, 3);
  it('lists sentinel setups, kills and the plant in time order, nothing else', () => {
    expect(ev.map((e) => e.text)).toEqual([
      'Kess set up Trapwire',
      'Xeppaa set up Turret',
      'Xeppaa killed Kess (Bulldog)',
      'Xeppaa planted on C (detonated)',
    ]);
  });
  it('keeps unknown positions as null so they are never drawn', () => {
    const kill = ev.find((e) => e.kind === 'kill')!;
    expect(kill.x).toBeNull();
    expect(kill.kx).toBe(0.6);
  });
});

describe('clock', () => {
  it('shows the buy phase as "buy" and live time as m:ss', () => {
    expect(clock(-23.4)).toBe('buy');
    expect(clock(0)).toBe('0:00');
    expect(clock(63.9)).toBe('1:03');
  });
});

describe('findingRing', () => {
  it('centres on the counted points and reaches the farthest one', () => {
    const r = findingRing([
      { round: 1, x: 0.4, y: 0.5, counted: true, t: 0 },
      { round: 2, x: 0.6, y: 0.5, counted: true, t: 0 },
      { round: 3, x: 0.9, y: 0.9, counted: false, t: 0 },
    ]);
    expect(r.cx).toBeCloseTo(0.5);
    expect(r.cy).toBeCloseTo(0.5);
    expect(r.r).toBeCloseTo(0.1);
  });
});
