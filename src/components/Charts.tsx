import type { ReactNode } from 'react';

export interface Series {
  name: string;
  color: string;
}

export function ChartLegend({ items }: { items: { name: string; color: string; mark?: ReactNode }[] }) {
  return (
    <ul className="chart-legend" aria-label="Chart legend">
      {items.map((s) => (
        <li key={s.name}>{s.mark ?? <span className="swatch" style={{ background: s.color }} />} {s.name}</li>
      ))}
    </ul>
  );
}

const fmtDefault = (v: number) => `${Math.round(v * 100)}%`;

interface GroupedProps {
  title: string;
  rows: { label: string; values: number[]; note?: string }[];
  series: Series[];
  orientation?: 'horizontal' | 'vertical';
  max?: number;
  format?: (v: number) => string;
  axisLabel?: string;
  integer?: boolean; // whole-number axis (counts of rounds)
}

/** Grouped bars with value labels and a legend. Horizontal suits long labels, vertical suits few categories. */
export function GroupedBars({ title, rows, series, orientation = 'horizontal', max, format = fmtDefault, axisLabel, integer }: GroupedProps) {
  const m = integer ? Math.max(1, Math.ceil(max ?? Math.max(...rows.flatMap((r) => r.values)))) : max ?? Math.max(0.0001, ...rows.flatMap((r) => r.values)) * 1.1;
  const fracs = integer ? Array.from({ length: m + 1 }, (_, i) => i / m) : [0, 0.25, 0.5, 0.75, 1];
  const summary = `${title}. ${rows.map((r) => `${r.label}: ${r.values.map((v, i) => `${series[i].name} ${format(v)}`).join(', ')}`).join('; ')}`;
  if (orientation === 'horizontal') {
    const barH = 11;
    const gap = 3;
    const rowH = series.length * (barH + 1) + gap * 2 + 4;
    const left = 190;
    const W = 640;
    const H = rows.length * rowH + 26;
    return (
      <figure className="chart">
        <figcaption>{title}</figcaption>
        <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={summary}>
          {fracs.map((t) => (
            <g key={t}>
              <line x1={left + t * (W - left - 50)} x2={left + t * (W - left - 50)} y1={0} y2={H - 20} className="grid" />
              <text x={left + t * (W - left - 50)} y={H - 6} textAnchor="middle" className="axis">{format(m * t)}</text>
            </g>
          ))}
          {rows.map((r, i) => (
            <g key={r.label} transform={`translate(0 ${i * rowH + gap})`}>
              <text x={left - 8} y={rowH / 2 + 2} textAnchor="end" className="rowlabel">{r.label}</text>
              {r.values.map((v, k) => (
                <g key={k}>
                  <rect x={left} y={k * (barH + 1)} width={Math.max(0, (v / m) * (W - left - 50))} height={barH} fill={series[k].color} rx="2" />
                  <text x={left + (v / m) * (W - left - 50) + 4} y={k * (barH + 1) + barH - 2} className="val">{format(v)}</text>
                </g>
              ))}
            </g>
          ))}
        </svg>
        <ChartLegend items={series} />
      </figure>
    );
  }
  const W = 640;
  const H = 240;
  const top = 14;
  const bottom = 40;
  const left = 44;
  const groupW = (W - left - 10) / rows.length;
  const barW = Math.min(34, (groupW - 12) / series.length);
  const y = (v: number) => top + (1 - v / m) * (H - top - bottom);
  return (
    <figure className="chart">
      <figcaption>{title}</figcaption>
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={summary}>
        {fracs.map((t) => (
          <g key={t}>
            <line x1={left} x2={W - 6} y1={y(m * t)} y2={y(m * t)} className="grid" />
            <text x={left - 6} y={y(m * t) + 3} textAnchor="end" className="axis">{format(m * t)}</text>
          </g>
        ))}
        {rows.map((r, i) => {
          const gx = left + i * groupW + (groupW - barW * series.length) / 2;
          return (
            <g key={r.label}>
              {r.values.map((v, k) => (
                <g key={k}>
                  <rect x={gx + k * barW} y={y(v)} width={barW - 2} height={Math.max(0, H - bottom - y(v))} fill={series[k].color} rx="2" />
                  <text x={gx + k * barW + (barW - 2) / 2} y={y(v) - 3} textAnchor="middle" className="val">{format(v)}</text>
                </g>
              ))}
              <text x={left + i * groupW + groupW / 2} y={H - bottom + 14} textAnchor="middle" className="rowlabel">{r.label}</text>
              {r.note && <text x={left + i * groupW + groupW / 2} y={H - bottom + 27} textAnchor="middle" className="axis">{r.note}</text>}
            </g>
          );
        })}
        {axisLabel && <text x={W / 2} y={H - 2} textAnchor="middle" className="axis">{axisLabel}</text>}
      </svg>
      <ChartLegend items={series} />
    </figure>
  );
}

export function LineChart({ title, series, xMax, yMax, xLabel, yLabel }: { title: string; series: (Series & { points: { x: number; y: number }[] })[]; xMax: number; yMax: number; xLabel: string; yLabel: string }) {
  const W = 640;
  const H = 240;
  const l = 40;
  const b = 34;
  const t = 10;
  const px = (x: number) => l + (x / xMax) * (W - l - 10);
  const py = (y: number) => t + (1 - y / yMax) * (H - t - b);
  const summary = `${title}. ${series.map((s) => `${s.name} ends at ${s.points[s.points.length - 1]?.y}`).join('; ')}.`;
  return (
    <figure className="chart">
      <figcaption>{title}</figcaption>
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={summary}>
        {Array.from({ length: Math.floor(yMax / 3) + 1 }, (_, i) => i * 3).map((v) => (
          <g key={v}>
            <line x1={l} x2={W - 10} y1={py(v)} y2={py(v)} className="grid" />
            <text x={l - 6} y={py(v) + 3} textAnchor="end" className="axis">{v}</text>
          </g>
        ))}
        {Array.from({ length: Math.floor(xMax / 4) + 1 }, (_, i) => i * 4).map((v) => (
          <text key={v} x={px(v)} y={H - b + 14} textAnchor="middle" className="axis">{v}</text>
        ))}
        {[12, 24].filter((v) => v < xMax).map((v) => (
          <line key={v} x1={px(v)} x2={px(v)} y1={t} y2={H - b} className="halfline" />
        ))}
        {series.map((s) => (
          <polyline key={s.name} fill="none" stroke={s.color} strokeWidth="2.5" strokeLinejoin="round" points={s.points.map((p) => `${px(p.x)},${py(p.y)}`).join(' ')} />
        ))}
        <text x={W / 2} y={H - 4} textAnchor="middle" className="axis">{xLabel}</text>
        <text x={10} y={H / 2} transform={`rotate(-90 10 ${H / 2})`} textAnchor="middle" className="axis">{yLabel}</text>
      </svg>
      <ChartLegend items={[...series, { name: 'Dashed line = half-time / overtime start', color: '#999' }]} />
    </figure>
  );
}

export interface ForestRow {
  label: string;
  lo: number;
  hi: number;
  point: number;
  bar?: number;
}

export function ForestChart({ title, rows, max, unit }: { title: string; rows: ForestRow[]; max: number; unit: string }) {
  const W = 640;
  const left = 230;
  const rowH = 38;
  const H = rows.length * rowH + 34;
  const x = (v: number) => left + (v / max) * (W - left - 20);
  const summary = `${title}. ${rows.map((r) => `${r.label}: ${r.point} ${unit}, 95% range ${r.lo} to ${r.hi}${r.bar ? `, bar ${r.bar}` : ''}`).join('; ')}`;
  return (
    <figure className="chart">
      <figcaption>{title}</figcaption>
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={summary}>
        {Array.from({ length: max + 1 }, (_, i) => i).map((v) => (
          <g key={v}>
            <line x1={x(v)} x2={x(v)} y1={0} y2={H - 24} className={v === 0 ? 'zero' : 'grid'} />
            <text x={x(v)} y={H - 8} textAnchor="middle" className="axis">{v}</text>
          </g>
        ))}
        {rows.map((r, i) => {
          const cy = i * rowH + rowH / 2;
          return (
            <g key={r.label}>
              <text x={left - 10} y={cy + 4} textAnchor="end" className="rowlabel">{r.label}</text>
              <line x1={x(r.lo)} x2={x(r.hi)} y1={cy} y2={cy} stroke="#0f6b66" strokeWidth="3" />
              <line x1={x(r.lo)} x2={x(r.lo)} y1={cy - 5} y2={cy + 5} stroke="#0f6b66" strokeWidth="2" />
              <line x1={x(r.hi)} x2={x(r.hi)} y1={cy - 5} y2={cy + 5} stroke="#0f6b66" strokeWidth="2" />
              <circle cx={x(r.point)} cy={cy} r="5" fill="#0f6b66" />
              {r.bar !== undefined && <line x1={x(r.bar)} x2={x(r.bar)} y1={cy - 14} y2={cy + 14} stroke="#b3261e" strokeWidth="2" strokeDasharray="4 3" />}
              <text x={x(r.hi) + 8} y={cy + 4} className="val">{r.point}</text>
            </g>
          );
        })}
        <text x={W - 20} y={H - 8} textAnchor="end" className="axis">{unit}</text>
      </svg>
      <ChartLegend items={[
        { name: 'Point estimate with 95% range', color: '#0f6b66' },
        { name: 'Bar set before testing (+1 pt)', color: '#b3261e' },
      ]} />
    </figure>
  );
}

export interface ScatterPoint {
  x: number;
  y: number;
  hit: boolean;
  tip: string;
}

/** Predicted (x) vs actual (y). Points inside the band are hits. Shapes differ so it reads without colour. */
export function Scatter({ title, points, tolerance }: { title: string; points: ScatterPoint[]; tolerance: number }) {
  const W = 420;
  const H = 360;
  const l = 44;
  const b = 38;
  const t = 10;
  // axis top: at least 70%, rounded up to the next 10% so no point is drawn outside the plot
  const m = Math.min(1, Math.max(0.7, Math.ceil(Math.max(0, ...points.flatMap((p) => [p.x, p.y])) * 10 - 1e-9) / 10));
  const ticks = Array.from({ length: Math.round(m * 10) + 1 }, (_, i) => i / 10);
  const px = (v: number) => l + (v / m) * (W - l - 12);
  const py = (v: number) => t + (1 - v / m) * (H - t - b);
  const hits = points.filter((p) => p.hit).length;
  return (
    <figure className="chart">
      <figcaption>{title}</figcaption>
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`${title}. ${hits} of ${points.length} findings fell inside the ±${tolerance * 100} point band.`}>
        {ticks.map((v) => (
          <g key={v}>
            <line x1={l} x2={W - 12} y1={py(v)} y2={py(v)} className="grid" />
            <text x={l - 6} y={py(v) + 3} textAnchor="end" className="axis">{Math.round(v * 100)}%</text>
            <text x={px(v)} y={H - b + 14} textAnchor="middle" className="axis">{Math.round(v * 100)}%</text>
          </g>
        ))}
        <polygon points={`${px(0)},${py(0)} ${px(m - tolerance)},${py(m)} ${px(m)},${py(m)} ${px(m)},${py(m - tolerance)} ${px(tolerance)},${py(0)}`} fill="#0f6b66" opacity="0.08" />
        <line x1={px(0)} y1={py(0)} x2={px(m)} y2={py(m)} stroke="#0f6b66" strokeDasharray="5 4" />
        {[...points].sort((p, q) => Number(p.hit) - Number(q.hit)).map((p, i) => ( // misses first, so hits sit on top
          <g key={i} transform={`translate(${px(p.x)} ${py(p.y)})`}>
            <title>{p.tip}</title>
            {p.hit ? <circle r="5" fill="#1b7a3a" stroke="#fff" /> : <path d="M-3.5 -3.5L3.5 3.5M3.5 -3.5L-3.5 3.5" stroke="#d0453c" strokeWidth="1.5" opacity="0.55" />}
          </g>
        ))}
        <text x={(l + W) / 2} y={H - 4} textAnchor="middle" className="axis">Predicted share of rounds</text>
        <text x={10} y={H / 2} transform={`rotate(-90 10 ${H / 2})`} textAnchor="middle" className="axis">Actual share</text>
      </svg>
      <ChartLegend items={[
        { name: 'Hit', color: '#1b7a3a', mark: <span style={{ color: '#1b7a3a' }}>●</span> },
        { name: 'Miss', color: '#d0453c', mark: <span style={{ color: '#d0453c', opacity: 0.7 }}>✕</span> },
        { name: `Shaded band = within ±${tolerance * 100} points (dashed line = perfect)`, color: '#9cc9c5' },
      ]} />
    </figure>
  );
}
