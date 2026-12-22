import './after.css';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { PlayerRef } from '../types';
import type { Finding } from '../lib/summary';
import { Portrait } from '../board/Portrait';
import { Ring, ringGeometry } from '../board/Ring';
import { useCoverTapes, useMapSize } from '../board/MapCanvas';
import { placeBox, stackLabels } from '../board/relax';
import { Roll } from '../board/Roll';
import { clock, findingRing } from './model';
import { onSkip } from '../lib/entrance';

/**
 * The finding reveal (design doc §6 Motion, §7.1): the ring draws itself (280 ms) while every round of the half lands
 * in round order (from 80 ms, 25 ms apart, so 12 rounds are done by ~450 ms: coaches flick between findings) and the count rolls up as yellow dots land. Dots stay at their true positions; only
 * dots that overlap show one list of their round numbers below them instead of their own labels.
 * Must be rendered inside a MapCanvas.
 */
export function FindingView({ finding, player, animate, times, showcase = false }: {
  finding: Finding; player: PlayerRef; animate: boolean;
  /** Landing time (ms) of each round in round order, for a page entrance that keeps other pieces in step (lib/entrance.ts). */
  times?: number[];
  /** Page entrance styling: counted rounds drop in from above and overshoot into place. */
  showcase?: boolean;
}) {
  const size = useMapSize();
  const ring = findingRing(finding.points);
  const pts = [...finding.points].sort((a, b) => a.round - b.round);
  const { stackOf, tags } = size ? stackLabels(pts.map((p) => ({ id: String(p.round), x: p.x, y: p.y })), size) : { stackOf: {} as Record<string, string>, tags: {} };
  const [landed, setLanded] = useState(animate ? 0 : pts.length);
  const who = useRef<HTMLSpanElement>(null);
  const cover = useCoverTapes();
  const [boxAt, setBoxAt] = useState<{ left: number; top: number } | null>(null);

  useEffect(() => {
    if (!animate) { setLanded(pts.length); return; }
    setLanded(0);
    const ids = pts.map((_, k) => window.setTimeout(() => setLanded(k + 1), times?.[k] ?? 80 + k * 25));
    const off = onSkip(() => { ids.forEach((id) => window.clearTimeout(id)); setLanded(pts.length); }); // a click or key ends the entrance
    return () => { ids.forEach((id) => window.clearTimeout(id)); off(); };
  }, [animate, finding]); // pts and times derive from finding and the mount; a new finding remounts this view anyway

  // Count box: beside the ring on the side that covers the fewest callout tapes, dots and round lists (measured, so
  // it follows the tapes the canvas shows at this size). Runs when the map size or finding changes.
  useLayoutEffect(() => {
    const el = who.current, canvas = el?.closest('.mapcanvas');
    if (!el || !canvas || !size) return;
    const o = canvas.getBoundingClientRect();
    const rel = (r: DOMRect) => ({ x: r.left - o.left, y: r.top - o.top, w: r.width, h: r.height });
    // covering a dot or a round list hides data; covering a callout only hides context
    const avoid = [...canvas.querySelectorAll('.tape:not(.off):not(.covered), .rd-stack')].map((t) => ({ ...rel(t.getBoundingClientRect()), weight: t.classList.contains('rd-stack') ? 8 : t.classList.contains('site') ? 4 : 1 }))
      .concat(pts.map((p) => ({ x: p.x * size - 11, y: p.y * size - 11, w: 22, h: 22, weight: 8 })));
    const at = placeBox({ x: ring.cx * size, y: ring.cy * size, r: ringGeometry(ring, size).rPx }, { w: el.offsetWidth, h: el.offsetHeight }, size, avoid, 10, size < 520);
    if (!boxAt || at.left !== boxAt.left || at.top !== boxAt.top) setBoxAt(at);
    // tapes the box, a round list or a dot hides by a fifth or more
    const over = [{ x: at.left, y: at.top, w: el.offsetWidth, h: el.offsetHeight }, ...[...canvas.querySelectorAll('.rd-stack, .findingview .rd')].map((t) => rel(t.getBoundingClientRect()))];
    const ov = (a: { x: number; y: number; w: number; h: number }, b: typeof a) => Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x)) * Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y));
    cover([...canvas.querySelectorAll<HTMLElement>('.tape:not(.site)')].filter((t) => {
      const r = rel(t.getBoundingClientRect());
      return over.some((o) => ov(r, o) >= 0.2 * r.w * r.h);
    }).map((t) => t.dataset.name!));
  }, [size, finding]); // the box sits by the ring and the tapes, which do not change as dots land
  useEffect(() => () => cover([]), [cover]);

  const counted = pts.slice(0, landed).filter((p) => p.counted).length;
  const stacks = new Map<string, typeof pts>();
  for (const p of pts) { const s = stackOf[String(p.round)]; if (s) stacks.set(s, [...(stacks.get(s) ?? []), p]); }
  return (
    <div className={`findingview${showcase ? ' showcase' : ''}`}>
      {size > 0 && <Ring cx={ring.cx} cy={ring.cy} r={ring.r} mapPx={size} animate={animate} />}
      {pts.map((p, k) => {
        return (
          <span key={p.round} data-r={p.round} className={`rd ${p.counted ? 'hit' : 'miss'}${k < landed ? ' in' : ''}`} style={{ left: `${p.x * 100}%`, top: `${p.y * 100}%` }}
            role="img" aria-label={`Round ${p.round}: ${p.counted ? p.ability ?? finding.spot : 'elsewhere'}, ${clock(p.t)}`}>
            {!stackOf[String(p.round)] && <span className="lbl">{p.round}</span>}
          </span>
        );
      })}
      {[...stacks.values()].map((g) => {
        const shown = g.filter((p) => pts.indexOf(p) < landed);
        const tag = tags[stackOf[String(g[0].round)]];
        return (
          <span key={g[0].round} className={`rd-stack${shown.length ? ' in' : ''}`} aria-hidden="true" style={{ left: tag.x, top: tag.y, minWidth: tag.w }}>
            {g.map((p) => <span key={p.round} className={`${p.counted ? 'hit' : 'miss'}${shown.includes(p) ? '' : ' wait'}`}>{p.round}</span>)}
          </span>
        );
      })}
      <span ref={who} className={`who${landed > 0 && boxAt ? ' in' : ''}`} style={boxAt ?? { left: 0, top: 0 }}>
        <Portrait agent={player.agent} name={player.name} team={player.team} size={34} />
        <span><b className="cond"><Roll value={counted} animate={animate} /><small> of {finding.of}</small></b><span className="where">rounds at {finding.spot}</span></span>
      </span>
    </div>
  );
}
