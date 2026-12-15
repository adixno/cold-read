/**
 * A tested gain and its 95% range on one small scale (design doc §7.4): a line from lo to hi, a dot at the
 * point estimate, and a dashed tick at the bar set before testing. Every bar on a page shares `max`.
 */
export function IntervalBar({ lo, hi, point, bar, max, unit = 'points' }: { lo: number; hi: number; point: number; bar?: number; max: number; unit?: string }) {
  const W = 280, H = 34, pad = 6;
  const x = (v: number) => pad + (Math.max(0, Math.min(max, v)) / max) * (W - 2 * pad);
  const label = `${point} ${unit}, 95% range ${lo} to ${hi}${bar !== undefined ? `; the bar set before testing was ${bar}` : ''}; scale 0 to ${max}`;
  return (
    <svg className="ivbar" viewBox={`0 0 ${W} ${H}`} width={W} height={H} role="img" aria-label={label}>
      <line className="iv-axis" x1={x(0)} x2={x(max)} y1={12} y2={12} />
      <line className="iv-zero" x1={x(0)} x2={x(0)} y1={5} y2={19} />
      {bar !== undefined && <line className="iv-bar" x1={x(bar)} x2={x(bar)} y1={2} y2={22} />}
      <line className="iv-range" x1={x(lo)} x2={x(hi)} y1={12} y2={12} />
      <circle className="iv-pt" cx={x(point)} cy={12} r={5} />
      <text className="iv-tick" x={x(0)} y={H - 1} textAnchor="start">0</text>
      <text className="iv-tick" x={x(max)} y={H - 1} textAnchor="end">+{max}</text>
    </svg>
  );
}
