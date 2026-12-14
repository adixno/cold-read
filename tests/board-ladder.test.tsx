import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { Ladder, nextRound, type LadderRound } from '../src/board/Ladder';

const rounds: LadderRound[] = Array.from({ length: 26 }, (_, i) => {
  const n = i + 1;
  return { n, won: n % 3 !== 0, side: n <= 12 ? 'attack' : n <= 24 ? 'defence' : n % 2 ? 'attack' : 'defence', half: n <= 12 ? 1 : n <= 24 ? 2 : 3 };
});

describe('Ladder', () => {
  const html = renderToStaticMarkup(<Ladder rounds={rounds} selected={5} onSelect={() => undefined} marks={{ 3: 'on', 4: 'dim' }} />);
  it('is one tab stop: only the selected round is focusable', () => {
    expect(html.match(/tabindex="0"/g)).toHaveLength(1);
    expect(html.match(/tabindex="-1"/g)).toHaveLength(25);
    expect(html).toMatch(/aria-selected="true"[^>]*data-r="5"|data-r="5"[^>]*aria-selected="true"/);
  });
  it('breaks at the side swap and before overtime, and shows overtime sides', () => {
    expect(html).toContain('Sides swap');
    expect(html).toContain('Overtime');
    expect(html).toMatch(/data-r="25"[\s\S]*?>A</);
    expect(html).toMatch(/data-r="26"[\s\S]*?>D</);
  });
  it('writes the result as a letter, not only a colour', () => {
    expect(html).toMatch(/data-r="3"[\s\S]*?>L</);
    expect(html).toMatch(/data-r="1"[\s\S]*?>W</);
  });
  it('marks rounds of the selected finding at full strength and others dimmed', () => {
    expect(html).toMatch(/data-r="3"[\s\S]*?class="mk on"/);
    expect(html).toMatch(/data-r="4"[\s\S]*?class="mk dim"/);
  });
});

describe('nextRound', () => {
  const ns = rounds.map((r) => r.n);
  it('moves with the arrows and stops at the ends', () => {
    expect(nextRound(ns, 5, 'ArrowDown')).toBe(6);
    expect(nextRound(ns, 5, 'ArrowUp')).toBe(4);
    expect(nextRound(ns, 1, 'ArrowUp')).toBe(1);
    expect(nextRound(ns, 26, 'ArrowDown')).toBe(26);
  });
  it('jumps with Home and End and ignores other keys', () => {
    expect(nextRound(ns, 9, 'Home')).toBe(1);
    expect(nextRound(ns, 9, 'End')).toBe(26);
    expect(nextRound(ns, 9, 'a')).toBeNull();
  });
});
