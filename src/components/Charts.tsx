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
    const barH = 12;
    const gap = 6; // above and below each group, so groups read apart
    const rowH = series.length * (barH + 2) + gap * 2;
    const left = 96;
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
                  <rect x={left} y={k * (barH + 2)} width={Math.max(0, (v / m) * (W - left - 50))} height={barH} fill={series[k].color} rx="2" />
                  <text x={left + (v / m) * (W - left - 50) + 4} y={k * (barH + 2) + barH - 2} className="val">{format(v)}</text>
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

export interface ScatterPoint {
  x: number;
  y: number;
  hit: boolean;
  tip: string;
}

/**
 * Predicted (x) against actual (y) share for every prediction (design doc §7.3). Square, both axes on one domain
 * (`scatterDomain`), a dashed 45° line for a perfect prediction and a faint band for the hit tolerance.
 * Hits are filled circles, misses crosses, so it reads without colour; yellow is not used (it means habit only).
 */
export function Scatter({ title, points, tolerance, domain }: { title: string; points: ScatterPoint[]; tolerance: number; domain: number }) {
  const P = 340; // plot side
  const l = 64, t = 12, r = 20, b = 56;
  const W = l + P + r, H = t + P + b;
  const m = domain;
  const px = (v: number) => l + (v / m) * P;
  const py = (v: number) => t + (1 - v / m) * P;
  const ticks = Array.from({ length: Math.round(m * 10) + 1 }, (_, i) => i / 10);
  const hits = points.filter((p) => p.hit).length;
  const band = `${px(0)},${py(0)} ${px(Math.max(0, m - tolerance))},${py(m)} ${px(m)},${py(m)} ${px(m)},${py(Math.max(0, m - tolerance))} ${px(Math.min(m, tolerance))},${py(0)}`;
  return (
    <figure className="chart scatter">
      <figcaption>{title}</figcaption>
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`${title}. ${hits} of ${points.length} predictions fell within ${tolerance * 100} points of what happened.`}>
        <rect className="sc-frame" x={l} y={t} width={P} height={P} />
        {ticks.map((v) => (
          <g key={v}>
            <line x1={l} x2={l + P} y1={py(v)} y2={py(v)} className="grid" />
            <line x1={px(v)} x2={px(v)} y1={t} y2={t + P} className="grid" />
            {Math.round(v * 10) % 2 === 0 && <>{/* label every other line: ten labels on 340 px ran together */}
              <text x={l - 10} y={py(v) + 4} textAnchor="end" className="axis">{Math.round(v * 100)}%</text>
              <text x={px(v)} y={t + P + 20} textAnchor="middle" className="axis">{Math.round(v * 100)}%</text>
            </>}
          </g>
        ))}
        <polygon points={band} className="sc-band" />
        <line x1={px(0)} y1={py(0)} x2={px(m)} y2={py(m)} className="sc-perfect" />
        {[...points].sort((p, q) => Number(p.hit) - Number(q.hit)).map((p, i) => ( // misses first, so hits sit on top
          <g key={i} className={`sc-pt ${p.hit ? 'hit' : 'miss'}`} transform={`translate(${px(p.x)} ${py(p.y)})`}>
            <title>{p.tip}</title>
            {p.hit ? <circle r="5" /> : <path d="M-4 -4L4 4M4 -4L-4 4" />}
          </g>
        ))}
        <text x={l + P / 2} y={H - 6} textAnchor="middle" className="axis">Predicted share of rounds</text>
        <text x={14} y={t + P / 2} transform={`rotate(-90 14 ${t + P / 2})`} textAnchor="middle" className="axis">Actual share</text>
      </svg>
      <ChartLegend items={[
        { name: 'Hit', color: '', mark: <svg width="12" height="12" aria-hidden="true"><circle cx="6" cy="6" r="5" fill="var(--t1)" /></svg> },
        { name: 'Miss', color: '', mark: <svg width="12" height="12" aria-hidden="true"><path d="M2 2L10 10M10 2L2 10" stroke="var(--t2)" strokeWidth="2" /></svg> },
        { name: `Shaded: within ${tolerance * 100} points. Dashed: a perfect prediction.`, color: '', mark: <span /> },
      ]} />
    </figure>
  );
}
