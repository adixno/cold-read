import { describe, expect, it } from 'vitest';
import { dodgeTapes, fanOut, placeBox, stackLabels } from '../src/board/relax';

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
  it('covers a callout rather than a dot or round list', () => {
    const dots = [{ x: 200, y: 280, w: 22, h: 22, weight: 8 }, { x: 330, y: 280, w: 22, h: 22, weight: 8 }, { x: 290, y: 345, w: 22, h: 22, weight: 8 }];
    const tape = { x: 220, y: 200, w: 60, h: 16 }; // above the ring
    const at = placeBox({ x: 300, y: 300, r: 30 }, box, 700, [...dots, tape]);
    const covers = (d: { x: number; y: number; w: number; h: number }) => at.left < d.x + d.w && d.x < at.left + box.w && at.top < d.y + d.h && d.y < at.top + box.h;
    expect(dots.some(covers)).toBe(false);
  });
  it('on a small map, uses an empty map corner rather than cover a dot', () => {
    const near = [{ x: 0, y: 150, w: 300, h: 140, weight: 8 }]; // dots all round the ring
    expect(placeBox({ x: 150, y: 220, r: 20 }, { w: 120, h: 40 }, 300, near, 10, true)).toEqual({ left: 6, top: 6 });
  });
  it('tries the corners when all four sides are taken', () => {
    const sides = [{ x: 345, y: 290, w: 22, h: 22, weight: 8 }, { x: 230, y: 290, w: 22, h: 22, weight: 8 }, { x: 290, y: 345, w: 22, h: 22, weight: 8 }, { x: 290, y: 240, w: 22, h: 22, weight: 8 }];
    const at = placeBox({ x: 300, y: 300, r: 30 }, box, 700, sides);
    expect(at.left !== 210 && at.left !== 240 && at.left !== 80).toBe(true);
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

describe('fanOut', () => {
  const at = (pts: { id: string; x: number; y: number }[], size: number) => {
    const o = fanOut(pts, size);
    return Object.fromEntries(pts.map((p) => [p.id, { x: p.x * size + o[p.id].dx, y: p.y * size + o[p.id].dy }]));
  };

  it('leaves a mark that overlaps nothing where it is', () => {
    expect(fanOut([{ id: 'a', x: 0.1, y: 0.1 }, { id: 'b', x: 0.9, y: 0.9 }], 318)).toEqual({ a: { dx: 0, dy: 0 }, b: { dx: 0, dy: 0 } });
  });

  it('spreads marks at one point evenly around it, at least minPx apart, centred where they were', () => {
    const pts = ['a', 'b', 'c', 'd'].map((id) => ({ id, x: 0.5, y: 0.5 }));
    const p = at(pts, 318);
    const ids = Object.keys(p);
    for (let i = 0; i < ids.length; i++)
      for (let j = i + 1; j < ids.length; j++) expect(Math.hypot(p[ids[i]].x - p[ids[j]].x, p[ids[i]].y - p[ids[j]].y)).toBeGreaterThanOrEqual(22 - 1e-9);
    expect(ids.reduce((s, k) => s + p[k].x, 0) / 4).toBeCloseTo(159);
    expect(ids.reduce((s, k) => s + p[k].y, 0) / 4).toBeCloseTo(159);
  });

  it('gives the same layout for the same input', () => {
    const pts = [{ id: 'a', x: 0.5, y: 0.5 }, { id: 'b', x: 0.51, y: 0.5 }, { id: 'c', x: 0.2, y: 0.2 }];
    expect(fanOut(pts, 318)).toEqual(fanOut(pts, 318));
  });
});

describe('fanOut: crowded callouts', () => {
  const place = (pts: { id: string; x: number; y: number }[], size: number) => {
    const o = fanOut(pts, size);
    return { o, p: pts.map((q) => ({ x: q.x * size + o[q.id].dx, y: q.y * size + o[q.id].dy })) };
  };

  it('separates neighbouring groups when there is room', () => {
    // two tight pairs 30 px apart: fanned separately, their circles would collide
    const pts = [{ id: 'a', x: 0.5, y: 0.5 }, { id: 'b', x: 0.5, y: 0.5 }, { id: 'c', x: 0.6, y: 0.5 }, { id: 'd', x: 0.6, y: 0.5 }, { id: 'e', x: 0.1, y: 0.1 }];
    const { o, p } = place(pts, 300);
    for (let i = 0; i < p.length; i++)
      for (let j = i + 1; j < p.length; j++) expect(Math.hypot(p[i].x - p[j].x, p[i].y - p[j].y)).toBeGreaterThanOrEqual(21);
    expect(o.e).toEqual({ dx: 0, dy: 0 });
  });

  it('never moves a mark more than 1.5 marks from its callout, however crowded', () => {
    const pts = Array.from({ length: 14 }, (_, k) => ({ id: `s${k}`, x: 0.5 + (k % 3) * 0.01, y: 0.5 }));
    const { o } = place(pts, 300);
    for (const v of Object.values(o)) expect(Math.hypot(v.dx, v.dy)).toBeLessThanOrEqual(33 + 1e-9);
  });
});
