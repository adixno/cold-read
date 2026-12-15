import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { ringGeometry, Ring } from '../src/board/Ring';

describe('Ring', () => {
  it('sizes the circle in pixels from the map width', () => {
    const g = ringGeometry({ cx: 0.5, cy: 0.25, r: 0.05 }, 700, 12);
    expect(g.rPx).toBeCloseTo(0.05 * 700 + 12);
    expect(g.left).toBeCloseTo(0.5 * 700 - g.size / 2);
    expect(g.top).toBeCloseTo(0.25 * 700 - g.size / 2);
    expect(g.length).toBeCloseTo(2 * Math.PI * g.rPx);
  });
  it('never shrinks under a dot when every counted round is on the same spot', () => {
    expect(ringGeometry({ cx: 0.5, cy: 0.5, r: 0 }, 700, 12).rPx).toBe(24);
  });
  it('starts undrawn when it will animate, and drawn when it will not', () => {
    const anim = renderToStaticMarkup(<Ring cx={0.5} cy={0.5} r={0.05} mapPx={700} animate />);
    const still = renderToStaticMarkup(<Ring cx={0.5} cy={0.5} r={0.05} mapPx={700} animate={false} />);
    const off = (html: string) => Number(html.match(/stroke-dashoffset:\s*([\d.]+)/)![1]);
    expect(off(anim)).toBeGreaterThan(0);
    expect(off(still)).toBe(0);
  });
});
