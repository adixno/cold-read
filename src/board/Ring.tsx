import './board.css';
import { useEffect, useState } from 'react';

/** Pixel geometry of the ring, so the stroke stays a clean 2 px circle at any map size. */
export function ringGeometry(c: { cx: number; cy: number; r: number }, mapPx: number, padPx = 12) {
  const rPx = Math.max(c.r * mapPx + padPx, 24); // rounds on one spot: the ring must still clear the 22 px dot
  const size = 2 * (rPx + 4);
  return { rPx, size, left: c.cx * mapPx - size / 2, top: c.cy * mapPx - size / 2, length: 2 * Math.PI * rPx };
}

/**
 * The yellow ring around a finding's counted rounds (design doc §6 Motion, §7.1).
 * cx, cy: centre (0..1 of the map); r: largest distance from the centre to a counted point (0..1 of the map width).
 * When `animate`, it starts undrawn and draws itself over 280 ms (board.css); otherwise (and under reduced motion) it is drawn at once.
 */
export function Ring({ cx, cy, r, mapPx, animate, padPx = 12 }: { cx: number; cy: number; r: number; mapPx: number; animate: boolean; padPx?: number }) {
  const g = ringGeometry({ cx, cy, r }, mapPx, padPx);
  const [drawn, setDrawn] = useState(!animate);
  useEffect(() => {
    if (!animate) { setDrawn(true); return; }
    setDrawn(false);
    const id = requestAnimationFrame(() => requestAnimationFrame(() => setDrawn(true)));
    return () => cancelAnimationFrame(id);
  }, [animate, cx, cy, r]);
  return (
    <svg className="ring" width={g.size} height={g.size} style={{ left: g.left, top: g.top }} aria-hidden="true">
      <circle
        cx={g.size / 2} cy={g.size / 2} r={g.rPx}
        transform={`rotate(-90 ${g.size / 2} ${g.size / 2})`}
        style={{ strokeDasharray: g.length, strokeDashoffset: drawn ? 0 : g.length }}
      />
    </svg>
  );
}
