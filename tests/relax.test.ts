import { describe, expect, it } from 'vitest';
import { relaxLabels } from '../src/board/relax';

const dist = (a: { x: number; y: number }, b: { x: number; y: number }) => Math.hypot(a.x - b.x, a.y - b.y);

describe('relaxLabels', () => {
  it('pulls the labels of identical points apart without moving any more than 11 px', () => {
    const pts = [{ id: 'r3', x: 0.5, y: 0.5 }, { id: 'r4', x: 0.5, y: 0.5 }, { id: 'r5', x: 0.5, y: 0.5 }];
    const size = 700;
    const shift = relaxLabels(pts, size);
    const placed = pts.map((p) => ({ x: p.x * size + shift[p.id].dx, y: p.y * size + shift[p.id].dy }));
    for (let i = 0; i < placed.length; i++) for (let j = i + 1; j < placed.length; j++) expect(dist(placed[i], placed[j])).toBeGreaterThanOrEqual(19); // with an 11 px limit, three labels on one point can be at most 11·√3 ≈ 19.05 px apart
    for (const p of pts) expect(Math.hypot(shift[p.id].dx, shift[p.id].dy)).toBeLessThanOrEqual(11.001);
  });

  it('leaves labels that do not overlap where they are', () => {
    const shift = relaxLabels([{ id: 'a', x: 0.1, y: 0.1 }, { id: 'b', x: 0.9, y: 0.9 }], 700);
    expect(shift.a).toEqual({ dx: 0, dy: 0 });
    expect(shift.b).toEqual({ dx: 0, dy: 0 });
  });

  it('is deterministic', () => {
    const pts = [{ id: 'a', x: 0.5, y: 0.5 }, { id: 'b', x: 0.5, y: 0.5 }];
    expect(relaxLabels(pts, 500)).toEqual(relaxLabels(pts, 500));
  });
});
