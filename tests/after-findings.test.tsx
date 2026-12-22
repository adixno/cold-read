import type { ReactElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import type { PlayerRef } from '../src/types';
import type { Finding } from '../src/lib/summary';
import { FindingList } from '../src/after/FindingList';

// FindingList links to Method with a router Link, so it renders inside a router
const render = (el: ReactElement) => renderToStaticMarkup(<MemoryRouter>{el}</MemoryRouter>);

const players: PlayerRef[] = [{ id: 'h1', name: 'Xeppaa', agent: 'Killjoy', team: 'home' }];
const f = (i: number): Finding => ({
  player: 'h1', kind: i % 2 ? 'position' : 'setup', spot: `Spot ${i}`, half: 1, side: 'attack', rounds: [1, 2, 3], of: 12,
  abilities: i % 2 ? [] : [['Alarmbot', 2], ['Turret', 1]], points: [],
});

describe('FindingList', () => {
  it('shows the rule line, each finding as a pressed-state button and its count', () => {
    const html = render(<FindingList findings={[f(0), f(1)]} players={players} selected={0} showAll={false} onSelect={() => undefined} onShowAll={() => undefined} />);
    expect(html).toContain('Same setup or standing spot in 3 or more rounds of one half');
    expect(html).toContain('Xeppaa set up at <span class="spot">Spot 0</span>');
    expect(html).toContain('Xeppaa held <span class="spot">Spot 1</span>');
    expect(html).toContain('2 Alarmbot, 1 Turret');
    expect(html.match(/aria-pressed="true"/g)).toHaveLength(1);
    expect(html).toMatch(/>3<[\s\S]*?of 12/);
  });
  it('shows six, then a Show all button with the total', () => {
    const many = Array.from({ length: 8 }, (_, i) => f(i));
    const html = render(<FindingList findings={many} players={players} selected={0} showAll={false} onSelect={() => undefined} onShowAll={() => undefined} />);
    expect(html.match(/class="finding[ "]/g)).toHaveLength(6);
    expect(html).toContain('Show all (8)');
    const all = render(<FindingList findings={many} players={players} selected={0} showAll onSelect={() => undefined} onShowAll={() => undefined} />);
    expect(all.match(/class="finding[ "]/g)).toHaveLength(8);
  });
  it('says plainly when there is nothing', () => {
    const html = render(<FindingList findings={[]} players={players} selected={-1} showAll={false} onSelect={() => undefined} onShowAll={() => undefined} />);
    expect(html).toContain('No setup or standing spot was repeated in 3 or more rounds of a half in this match.');
  });
});
