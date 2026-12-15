import './before.css';
import type { SpotCast } from '../types';
import { TIME_BUCKETS } from '../types';
import { useMapSize } from '../board/MapCanvas';
import { Ring } from '../board/Ring';
import { stackLabels, stackTag } from '../board/relax';
import { findingRing } from '../after/model';

const timeLabel = (t: SpotCast['time']) => TIME_BUCKETS.find((b) => b.id === t)?.label ?? t;

/**
 * The rounds behind the selected spot (design doc §7.2), drawn like an After finding: one yellow dot per round where
 * the player stood, a ring around them, and "G3 R14" tags; overlapping dots share one list. Casts with no position are not drawn.
 */
export function SpotRounds({ casts, animate }: { casts: SpotCast[]; animate: boolean }) {
  const size = useMapSize();
  const pts = casts.filter((c): c is SpotCast & { x: number; y: number } => c.x != null && c.y != null)
    .map((c) => ({ id: `G${c.g} R${c.r}`, x: c.x, y: c.y, c }));
  if (pts.length === 0) return null;
  const ring = findingRing(pts.map((p) => ({ round: 0, x: p.x, y: p.y, counted: true, t: 0 })));
  const { stackOf, tags } = size ? stackLabels(pts, size) : { stackOf: {} as Record<string, string>, tags: {} as Record<string, { x: number; y: number; w: number }> };
  const groups = new Map<string, typeof pts>();
  for (const p of pts) { const k = stackOf[p.id] ?? p.id; groups.set(k, [...(groups.get(k) ?? []), p]); }
  return (
    <div className="spotrounds">
      {size > 0 && <Ring cx={ring.cx} cy={ring.cy} r={ring.r} mapPx={size} animate={animate} />}
      {pts.map((p) => (
        <span key={p.id} className="sd" role="img" style={{ left: `${p.x * 100}%`, top: `${p.y * 100}%` }}
          aria-label={`Game ${p.c.g} round ${p.c.r}, ${p.c.player}, ${p.c.ability}, ${timeLabel(p.c.time)}`} />
      ))}
      {size > 0 && [...groups].map(([k, g]) => {
        const tag = tags[k] ?? stackTag(g, size);
        return (
          <span key={k} className="sd-tag" aria-hidden="true" style={{ left: tag.x, top: tag.y, minWidth: tag.w }}>
            {g.map((p) => <span key={p.id}>{p.id}</span>)}
          </span>
        );
      })}
    </div>
  );
}
