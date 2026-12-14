import './after.css';
import type { MatchFile } from '../types';
import { Portrait } from '../board/Portrait';
import { Ring } from '../board/Ring';
import { useMapSize } from '../board/MapCanvas';
import type { ReplayEvent } from './model';

/**
 * One round on the map (design doc §7.1): every player at their last known position by about 20 s (unknown positions
 * are not drawn), sentinel setups as diamonds and kills as an X with a dashed line from the killer. During a replay
 * (`current` >= 0) events appear in order, the actor is enlarged and killer and victim move to where the kill happened. `ring`: the selected finding's ring, when this round counts in it.
 */
export function RoundView({ match, round, events, current, ring }: { match: MatchFile; round: number; events: ReplayEvent[]; current: number; ring?: { cx: number; cy: number; r: number } }) {
  const size = useMapSize();
  const r = match.rounds.find((x) => x.n === round);
  if (!r) return null;
  const upTo = current < 0 ? events.length - 1 : current;
  const shown = events.slice(0, upTo + 1);
  const pos = new Map(r.positions.filter((p) => p.x !== null && p.y !== null).map((p) => [p.player, { x: p.x as number, y: p.y as number }]));
  const dead = new Set<string>();
  if (current >= 0) {
    for (const e of shown) {
      if (e.kind !== 'kill') continue;
      if (e.actor && e.kx != null && e.ky != null) pos.set(e.actor, { x: e.kx, y: e.ky });
      if (e.victim) { dead.add(e.victim); if (e.x !== null && e.y !== null) pos.set(e.victim, { x: e.x, y: e.y }); }
    }
  }
  const actor = current >= 0 ? events[current]?.actor : undefined;
  const team = (id?: string) => match.players.find((p) => p.id === id)?.team;
  return (
    <div className="roundview">
      {ring && size > 0 && <Ring cx={ring.cx} cy={ring.cy} r={ring.r} mapPx={size} animate={false} />}
      <svg className="kill-lines" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
        {shown.map((e, k) => e.kind === 'kill' && e.kx != null && e.ky != null && e.x !== null && e.y !== null ? (
          <line key={k} x1={e.kx * 100} y1={e.ky * 100} x2={e.x * 100} y2={e.y * 100} className={team(e.actor) === 'home' ? 'ally' : 'enemy'} vectorEffect="non-scaling-stroke" />
        ) : null)}
      </svg>
      {shown.map((e, k) => e.x === null || e.y === null || e.kind === 'plant' ? null : (
        <span key={k} className={`ev-${e.kind} ${team(e.actor) === 'home' ? 'ally' : 'enemy'}`} style={{ left: `${e.x * 100}%`, top: `${e.y * 100}%` }} aria-hidden="true" />
      ))}
      {match.players.map((p) => {
        const q = pos.get(p.id);
        if (!q) return null;
        return (
          <span key={p.id} className={`pl ${p.team}${dead.has(p.id) ? ' dead' : ''}${actor === p.id ? ' act' : ''}`} style={{ transform: `translate(${q.x * 100}cqw, ${q.y * 100}cqh)` }}>
            <Portrait agent={p.agent} name={p.name} team={p.team} size={30} />
          </span>
        );
      })}
    </div>
  );
}
