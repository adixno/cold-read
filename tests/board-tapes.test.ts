import { describe, expect, it } from 'vitest';
import { visibleTapes } from '../src/board/MapCanvas';

const calls = [
  { name: 'A Site', region: 'A', x: 0.4, y: 0.2 },
  { name: 'C Lobby', region: 'C', x: 0.7, y: 0.75 },
  { name: 'Mid Window', region: 'Mid', x: 0.68, y: 0.5 },
  { name: 'Attacker Spawn', region: 'Attacker', x: 0.9, y: 0.5 },
];

describe('visibleTapes', () => {
  it('shows sites and callouts on wide screens, never spawns unless hot', () => {
    expect(visibleTapes(calls, { narrow: false, hot: null, showAll: false }).map((c) => c.name)).toEqual(['A Site', 'C Lobby', 'Mid Window']);
  });
  it('shows only sites and the hot callout on narrow screens', () => {
    expect(visibleTapes(calls, { narrow: true, hot: 'C Lobby', showAll: false }).map((c) => c.name)).toEqual(['A Site', 'C Lobby']);
  });
  it('shows everything when asked', () => {
    expect(visibleTapes(calls, { narrow: true, hot: null, showAll: true })).toHaveLength(4);
  });
  it('labels sites by letter only', () => {
    expect(visibleTapes(calls, { narrow: false, hot: null, showAll: false })[0].label).toBe('A');
  });
});
