import { describe, expect, it } from 'vitest';
import { dodgeTapes, placeBox, stackLabels } from '../src/board/relax';

describe('stackLabels', () => {
  it('stacks a pair of overlapping labels and never moves a label off its dot', () => {
    const out = stackLabels([{ id: 'r3', x: 0.5, y: 0.5 }, { id: 'r4', x: 0.51, y: 0.5 }], 700);
    expect(out.stackOf).toEqual({ r3: 'r3', r4: 'r3' });
  });

  it('leaves labels that do not overlap on their dots', () => {
    expect(stackLabels([{ id: 'a', x: 0.1, y: 0.1 }, { id: 'b', x: 0.9, y: 0.9 }], 700).stackOf).toEqual({});
  });

  it('is deterministic', () => {
    const pts = [{ id: 'a', x: 0.5, y: 0.5 }, { id: 'b', x: 0.5, y: 0.5 }];
    expect(stackLabels(pts, 500)).toEqual(stackLabels(pts, 500));
  });

  it('stacks a pile of three or more labels instead of overlapping them', () => {
    const pts = ['r1', 'r2', 'r4'].map((id, k) => ({ id, x: 0.5 + k * 0.002, y: 0.5 }));
    const out = stackLabels([...pts, { id: 'r9', x: 0.9, y: 0.9 }], 700);
    for (const p of pts) expect(out.stackOf[p.id]).toBe('r1');
    expect(out.stackOf.r9).toBeUndefined();
  });

  it('merges two stacks whose round lists would touch', () => {
    const a = ['1', '2', '3'].map((id) => ({ id, x: 0.5, y: 0.5 }));
    const b = ['4', '6', '7'].map((id) => ({ id, x: 0.54, y: 0.5 })); // 28 px apart at 700 px: separate piles, lists ~36 px wide
    const out = stackLabels([...a, ...b], 700);
    for (const p of [...a, ...b]) expect(out.stackOf[p.id]).toBe('1');
  });

  it('keeps far-apart stacks separate', () => {
    const a = ['1', '2', '3'].map((id) => ({ id, x: 0.2, y: 0.5 }));
    const b = ['4', '6', '7'].map((id) => ({ id, x: 0.8, y: 0.5 }));
    const out = stackLabels([...a, ...b], 700);
    expect(out.stackOf['1']).toBe('1');
    expect(out.stackOf['4']).toBe('4');
  });
});

describe('placeBox', () => {
  const box = { w: 180, h: 54 };
  it('goes right of the ring when there is room', () => {
    expect(placeBox({ x: 200, y: 300, r: 30 }, box, 700, [])).toEqual({ left: 240, top: 273 });
  });
  it('switches side rather than leave the map', () => {
    expect(placeBox({ x: 620, y: 300, r: 30 }, box, 700, []).left).toBe(400);
  });
  it('switches side rather than cover a callout', () => {
    const tape = { x: 350, y: 290, w: 60, h: 16 }; // right of the ring
    expect(placeBox({ x: 300, y: 300, r: 30 }, box, 700, [tape])).toEqual({ left: 80, top: 273 });
  });
});

describe('stack lists', () => {
  it('go below the pile, or above it when a dot sits below', () => {
    const pile = [{ id: '1', x: 0.5, y: 0.5 }, { id: '5', x: 0.505, y: 0.5 }];
    const free = stackLabels(pile, 700).tags['1'];
    expect(free.y).toBeGreaterThan(350);
    const blocked = stackLabels([...pile, { id: '8', x: 0.5, y: 0.535 }], 700).tags['1'];
    expect(blocked.y + blocked.h).toBeLessThan(350);
  });
});

describe('dodgeTapes', () => {
  const r = (x: number, y: number) => ({ x, y, w: 80, h: 16 });
  const flip = (q: { h: number }) => q.h + 24;
  it('keeps tapes that do not touch', () => {
    expect(dodgeTapes([{ id: 'a', r: r(0, 0) }, { id: 'b', r: r(200, 0) }], flip)).toEqual({});
  });
  it('flips the later of two overlapping tapes below its point', () => {
    expect(dodgeTapes([{ id: 'a', r: r(0, 0) }, { id: 'b', r: r(40, 4) }], flip)).toEqual({ b: 'below' });
  });
  it('hides a tape with no clear spot, and never moves a fixed one', () => {
    const out = dodgeTapes([{ id: 'site', r: r(40, 44), fixed: true }, { id: 'a', r: r(0, 0) }, { id: 'b', r: r(30, 2) }, { id: 'c', r: r(60, 4) }], flip);
    expect(out).toEqual({ b: 'off', c: 'off' });
  });
});
