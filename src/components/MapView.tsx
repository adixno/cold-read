import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import type { MapInfo } from '../types';
import { MapSchematic } from './MapSchematic';

export interface View {
  s: number; // zoom 1..6
  fx: number; // translate as fraction of frame width
  fy: number;
}
export const DEFAULT_VIEW: View = { s: 1, fx: 0, fy: 0 };

export interface HeatPoint {
  x: number;
  y: number;
  v: number; // 0..1 absolute share
}

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
const clampView = (v: View): View => ({
  s: v.s,
  fx: clamp(v.fx, 1 - v.s, 0),
  fy: clamp(v.fy, 1 - v.s, 0),
});

function HeatCanvas({ points }: { points: HeatPoint[] }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = ref.current;
    if (!c) return;
    const ctx = c.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, c.width, c.height);
    for (const p of points) {
      const cx = p.x * c.width;
      const cy = p.y * c.height;
      const r = c.width * 0.075;
      const a = Math.min(0.85, 0.12 + p.v * 1.5);
      const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, r);
      g.addColorStop(0, `rgba(222,62,36,${a})`);
      g.addColorStop(1, 'rgba(222,62,36,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.fill();
    }
  }, [points]);
  return <canvas ref={ref} className="heat" width={700} height={700} aria-hidden="true" />;
}

interface Props {
  map: MapInfo;
  heat?: HeatPoint[];
  view?: View;
  onView?: (v: View) => void;
  interactive?: boolean;
  caption?: string;
  /** Overlay drawn in 0..1000 coordinates. Receives the zoom so markers can keep a constant size. */
  children?: (zoom: number) => ReactNode;
}

export function MapView({ map, heat, view, onView, interactive = true, caption, children }: Props) {
  const [local, setLocal] = useState<View>(DEFAULT_VIEW);
  const v = view ?? local;
  const setV = useCallback((n: View) => (onView ? onView(n) : setLocal(n)), [onView]);
  const vRef = useRef(v);
  vRef.current = v;
  const frame = useRef<HTMLDivElement>(null);
  const moved = useRef(false);

  // wheel zoom around the cursor (needs a non-passive listener)
  useEffect(() => {
    const el = frame.current;
    if (!el || !interactive) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const rect = el.getBoundingClientRect();
      const cx = (e.clientX - rect.left) / rect.width;
      const cy = (e.clientY - rect.top) / rect.height;
      const cur = vRef.current;
      const s = clamp(cur.s * (e.deltaY < 0 ? 1.15 : 1 / 1.15), 1, 6);
      const k = s / cur.s;
      setV(clampView({ s, fx: cx - (cx - cur.fx) * k, fy: cy - (cy - cur.fy) * k }));
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, [interactive, setV]);

  const onPointerDown = (e: React.PointerEvent) => {
    if (!interactive || e.button !== 0) return;
    const el = frame.current!;
    const rect = el.getBoundingClientRect();
    const sx = e.clientX;
    const sy = e.clientY;
    const start = vRef.current;
    moved.current = false;
    const move = (ev: PointerEvent) => {
      const dx = ev.clientX - sx;
      const dy = ev.clientY - sy;
      if (Math.abs(dx) + Math.abs(dy) > 4) moved.current = true;
      if (moved.current) setV(clampView({ ...start, fx: start.fx + dx / rect.width, fy: start.fy + dy / rect.height }));
    };
    const up = () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
  };

  const zoomBy = (f: number) => {
    const cur = vRef.current;
    const s = clamp(cur.s * f, 1, 6);
    const k = s / cur.s;
    setV(clampView({ s, fx: 0.5 - (0.5 - cur.fx) * k, fy: 0.5 - (0.5 - cur.fy) * k }));
  };

  return (
    <figure className="mapfig">
      {caption && <figcaption>{caption}</figcaption>}
      <div
        ref={frame}
        className={`mapframe ${interactive ? 'interactive' : ''}`}
        onPointerDown={onPointerDown}
        onClickCapture={(e) => {
          if (moved.current) {
            e.stopPropagation();
            moved.current = false;
          }
        }}
      >
        <div
          className="maplayer"
          style={{ transform: `translate(${v.fx * 100}%, ${v.fy * 100}%) scale(${v.s})` }}
        >
          <MapSchematic id={map.id} name={map.name} sites={map.sites} image={map.image} />
          {heat && <HeatCanvas points={heat} />}
          <svg className="overlay" viewBox="0 0 1000 1000" preserveAspectRatio="none">
            {children?.(v.s)}
          </svg>
        </div>
        {interactive && (
          <div className="zoomctl no-print">
            <button className="btn-icon" aria-label="Zoom in" onClick={() => zoomBy(1.4)}>+</button>
            <button className="btn-icon" aria-label="Zoom out" onClick={() => zoomBy(1 / 1.4)}>−</button>
            <button className="btn-icon" aria-label="Reset view" onClick={() => setV(DEFAULT_VIEW)}>⟲</button>
          </div>
        )}
      </div>
    </figure>
  );
}
