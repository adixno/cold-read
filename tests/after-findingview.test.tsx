import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import type { PlayerRef } from '../src/types';
import type { Finding } from '../src/lib/summary';
import { FindingView } from '../src/after/FindingView';

const player: PlayerRef = { id: 'h1', name: 'Xeppaa', agent: 'Killjoy', team: 'home' };
const finding: Finding = {
  player: 'h1', kind: 'setup', spot: 'C Lobby', half: 1, side: 'attack', rounds: [3, 4, 5], of: 12, abilities: [['Alarmbot', 3]],
  points: [
    { round: 1, x: 0.2, y: 0.2, counted: false, t: -5 },
    { round: 3, x: 0.7, y: 0.75, counted: true, t: -20, ability: 'Alarmbot' },
    { round: 4, x: 0.7, y: 0.75, counted: true, t: -18, ability: 'Alarmbot' },
    { round: 5, x: 0.71, y: 0.76, counted: true, t: -19, ability: 'Alarmbot' },
  ],
};

describe('FindingView', () => {
  const html = renderToStaticMarkup(<FindingView finding={finding} player={player} animate={false} />);
  it('draws one numbered dot per round, yellow for counted rounds', () => {
    expect(html.match(/class="rd hit/g)).toHaveLength(3);
    expect(html.match(/class="rd miss/g)).toHaveLength(1);
    for (const r of [1, 3, 4, 5]) expect(html).toContain(`>${r}</span>`);
  });
  it('labels the cluster with the same count as the finding', () => {
    expect(html).toMatch(/class="cn"><span>3<\/span>/);
    expect(html).toContain('of 12');
    expect(html).toContain('rounds at C Lobby');
  });
  it('gives every dot a text alternative', () => {
    expect(html).toContain('Round 3: Alarmbot, buy');
    expect(html).toContain('Round 1: elsewhere, buy');
  });
});
