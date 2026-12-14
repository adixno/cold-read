import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import type { MatchFile } from '../src/types';
import { RoundView } from '../src/after/RoundView';
import { RoundPanel } from '../src/after/RoundPanel';
import { roundEvents } from '../src/after/model';

const match = {
  players: [
    { id: 'h1', name: 'Xeppaa', agent: 'Killjoy', team: 'home' },
    { id: 'a1', name: 'Kess', agent: 'Cypher', team: 'away' },
  ],
  rounds: [{
    n: 7, half: 1, homeSide: 'attack', winner: 'away', endReason: 'elimination', operator: { home: null, away: null }, spike: null,
    positions: [{ player: 'h1', x: 0.7, y: 0.7, alive: true }, { player: 'a1', x: null, y: null, alive: true }],
    casts: [{ player: 'h1', ability: 'Alarmbot', category: 'sentinel', use: 'setup', x: 0.72, y: 0.74, t: -10 }],
    kills: [{ killer: 'a1', victim: 'h1', x: 0.6, y: 0.6, kx: null, ky: null, t: 31, weapon: 'Vandal' }],
    firstDeath: 'h1',
  }],
} as unknown as MatchFile;

describe('RoundView', () => {
  const html = renderToStaticMarkup(<RoundView match={match} round={7} events={roundEvents(match, 7)} current={-1} />);
  it('draws only players whose position is known', () => {
    expect(html.match(/class="pl /g)).toHaveLength(1);
    expect(html).toContain('Xeppaa');
    expect(html).not.toMatch(/title="Kess/);
  });
  it('draws setups and kills, without a kill line when the killer position is unknown', () => {
    expect(html.match(/class="ev-setup/g)).toHaveLength(1);
    expect(html.match(/class="ev-kill/g)).toHaveLength(1);
    expect(html).not.toContain('<line');
  });
});

describe('RoundPanel', () => {
  const html = renderToStaticMarkup(<RoundPanel match={match} round={7} events={roundEvents(match, 7)} current={-1} playing={false} onToggle={() => undefined} findingLink="/after?match=x&finding=0&round=7" />);
  it('names the round, its side and result', () => {
    expect(html).toContain('Round 7');
    expect(html).toContain('Attack · lost');
  });
  it('lists events with their time and names unknown positions', () => {
    expect(html).toContain('buy');
    expect(html).toContain('Xeppaa set up Alarmbot');
    expect(html).toContain('0:31');
    expect(html).toContain('Kess: position unknown');
  });
  it('has the replay and copy-link buttons and the cast-from note', () => {
    expect(html).toContain('Replay round');
    expect(html).toContain('Copy link to this finding');
    expect(html).toContain('where each player stood when they used the ability, not where it landed');
  });
});
