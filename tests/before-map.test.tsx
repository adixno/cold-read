import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import type { Spot, SpotCast } from '../src/types';
import type { FilteredSpot } from '../src/lib/filters';
import { SizeCtx } from '../src/board/MapCanvas';
import { SpotMarks } from '../src/before/SpotMarks';
import { SpotRounds } from '../src/before/SpotRounds';

const at = (x: number, y: number, g = 1, r = 1, extra: Partial<SpotCast> = {}): SpotCast =>
  ({ g, r, player: 'Ash', agent: 'Cypher', ability: 'Trapwire', time: 'buy', t: -10, x, y, use: 'setup', ...extra });
const spot = (id: string, label: Spot['label'], rounds: number, x: number): FilteredSpot => ({
  spot: { id, name: id, side: 'defence', category: 'sentinel', x, y: 0.4, label, rounds, totalRounds: 20, leagueShare: 0.1, leagueRows: [], casts: [] },
  casts: [], rounds, share: rounds / 20, leagueShare: 0.1,
});
const sized = (node: React.ReactNode) => renderToStaticMarkup(<SizeCtx.Provider value={700}>{node}</SizeCtx.Provider>);
const spots = [spot('A Tower', 'habit', 9, 0.3), spot('C Site', 'standard', 6, 0.5), spot('B Back', 'too_few', 2, 0.7)];

describe('SpotMarks', () => {
  it('spot marks: shapes by label', () => {
    const html = sized(<SpotMarks spots={spots} selectedId={null} onSelect={() => {}} layer="them" />);
    expect(html.match(/class="sm habit/g)).toHaveLength(1);
    expect(html).toMatch(/class="sm habit[^"]*"[^>]*>.*?>9</);
    expect(html.match(/class="sm standard/g)).toHaveLength(1);
    expect(html.match(/class="sm too_few/g)).toHaveLength(1);
    expect(html).toContain('aria-label="A Tower, Their habit, 9 rounds"');
    expect(html).toContain('aria-pressed="false"');
  });
  it('spot marks: league layer', () => {
    const html = sized(<SpotMarks spots={spots} selectedId={null} onSelect={() => {}} layer="league" />);
    expect(html.match(/<button/g)).toBeNull();
    expect(html.match(/class="disc"/g)).toHaveLength(3);
  });
});

describe('SpotRounds', () => {
  it('spot rounds: skips casts without a position', () => {
    const html = sized(<SpotRounds casts={[at(0.3, 0.3, 1, 1), at(0.6, 0.6, 1, 2), at(0.5, 0.5, 1, 3, { x: null, y: null })]} animate={false} />);
    expect(html.match(/class="sd"/g)).toHaveLength(2);
    expect(html).not.toContain('left:50%;top:50%');
  });
  it('spot rounds: identical points', () => {
    const html = sized(<SpotRounds casts={[at(0.4, 0.4, 1, 1), at(0.4, 0.4, 1, 2), at(0.4, 0.4, 1, 3)]} animate={false} />);
    expect(html).toContain('class="ring"');
    expect(html.match(/class="sd-tag/g)).toHaveLength(1);
    expect(html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ')).toContain('G1 R1 G1 R2 G1 R3');
  });
  it('spot rounds: 32 rounds', () => {
    const casts = Array.from({ length: 32 }, (_, i) => at(0.1 + (i % 8) * 0.1, 0.1 + Math.floor(i / 8) * 0.2, 1 + Math.floor(i / 12), 1 + (i % 12)));
    const html = sized(<SpotRounds casts={casts} animate={false} />);
    expect(html.match(/class="sd"/g)).toHaveLength(32);
    for (const c of casts) expect(html.split(`>G${c.g} R${c.r}<`).length - 1, `G${c.g} R${c.r}`).toBe(1);
  });
  it('spot rounds: text alternatives', () => {
    const html = sized(<SpotRounds casts={[at(0.4, 0.4, 1, 3)]} animate={false} />);
    expect(html).toContain('aria-label="Game 1 round 3, Ash, Trapwire, Buy phase"');
  });
});

describe('SpotRounds tags', () => {
  it('spot rounds: tags stay inside the map at the right edge', () => {
    const html = renderToStaticMarkup(<SizeCtx.Provider value={300}><SpotRounds casts={[at(0.98, 0.5, 2, 14)]} animate={false} /></SizeCtx.Provider>);
    const left = Number(html.match(/class="sd-tag[^>]*style="left:([\d.]+)px/)![1]);
    const w = Number(html.match(/min-width:([\d.]+)px/)![1]);
    expect(left + w).toBeLessThanOrEqual(300);
  });
});

describe('SpotRounds clusters', () => {
  it('spot rounds: a cluster of more than 6 rounds gets one short tag, not a list', () => {
    const casts = Array.from({ length: 12 }, (_, i) => at(0.5, 0.5, 1 + Math.floor(i / 6), 1 + i));
    const html = sized(<SpotRounds casts={casts} animate={false} />);
    expect(html.match(/class="sd-tag/g)).toHaveLength(1);
    expect(html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ')).toContain('12 rounds');
    expect(html).not.toContain('>G1 R1<');
  });
});
