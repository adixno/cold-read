import './after.css';
import { useEffect, useState } from 'react';
import type { PlayerRef } from '../types';
import type { Finding } from '../lib/summary';
import { Portrait } from '../board/Portrait';
import { Ring } from '../board/Ring';
import { useMapSize } from '../board/MapCanvas';
import { relaxLabels } from '../board/relax';
import { clock, findingRing } from './model';

/**
 * The finding reveal (design doc §6 Motion, §7.1): the ring draws itself (520 ms), then every round of the half lands
 * in round order (120 ms apart) and the count rolls up as yellow dots land. Dots stay at their true positions; only
 * their number labels move apart when they overlap. Must be rendered inside a MapCanvas.
 */
export function FindingView({ finding, player, animate }: { finding: Finding; player: PlayerRef; animate: boolean }) {
  const size = useMapSize();
  const ring = findingRing(finding.points);
  const pts = [...finding.points].sort((a, b) => a.round - b.round);
  const shift = size ? relaxLabels(pts.map((p) => ({ id: String(p.round), x: p.x, y: p.y })), size) : {};
  const [landed, setLanded] = useState(animate ? 0 : pts.length);

  useEffect(() => {
    if (!animate) { setLanded(pts.length); return; }
    setLanded(0);
    const ids = pts.map((_, k) => window.setTimeout(() => setLanded(k + 1), 560 + k * 120));
    return () => ids.forEach((id) => window.clearTimeout(id));
  }, [animate, finding]); // eslint-disable-line react-hooks/exhaustive-deps

  const counted = pts.slice(0, landed).filter((p) => p.counted).length;
  const labelLeft = ring.cx > 0.6;
  const gapPct = (ring.r + 0.03) * 100;
  return (
    <div className="findingview">
      {size > 0 && <Ring cx={ring.cx} cy={ring.cy} r={ring.r} mapPx={size} animate={animate} />}
      {pts.map((p, k) => {
        const s = shift[String(p.round)] ?? { dx: 0, dy: 0 };
        return (
          <span key={p.round} className={`rd ${p.counted ? 'hit' : 'miss'}${k < landed ? ' in' : ''}`} style={{ left: `${p.x * 100}%`, top: `${p.y * 100}%` }}
            role="img" aria-label={`Round ${p.round}: ${p.counted ? p.ability ?? finding.spot : 'elsewhere'}, ${clock(p.t)}`}>
            <span className="lbl" style={s.dx || s.dy ? { transform: `translate(${s.dx}px, ${s.dy}px)` } : undefined}>{p.round}</span>
          </span>
        );
      })}
      <span className={`who${landed > 0 ? ' in' : ''}`} style={{ top: `${ring.cy * 100}%`, ...(labelLeft ? { right: `calc(${(1 - ring.cx) * 100}% + ${gapPct}%)` } : { left: `calc(${ring.cx * 100}% + ${gapPct}%)` }) }}>
        <Portrait agent={player.agent} name={player.name} team={player.team} size={34} />
        <span><b className="cond"><span className="cn">{counted}</span><small> of {finding.of}</small></b><span className="where">rounds at {finding.spot}</span></span>
      </span>
    </div>
  );
}
