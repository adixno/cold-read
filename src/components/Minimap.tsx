import { useEffect, useMemo, useState } from 'react';
import type { MapInfo, MatchFile, RoundData } from '../types';
import { MapView } from './MapView';
import { Card } from './ui';

type Sel = { kind: 'pos' | 'cast' | 'kill' | 'spike'; i: number } | null;
const END_TEXT = { elimination: 'won by elimination', detonated: 'spike detonated', defused: 'spike defused', time: 'round time expired' } as const;

export function Minimap({ match, map, round }: { match: MatchFile; map: MapInfo; round: RoundData }) {
  const [sel, setSel] = useState<Sel>(null);
  const [show, setShow] = useState({ pos: true, cast: true, kill: true, spike: true });
  useEffect(() => setSel(null), [round.n, match.id]);
  const byId = useMemo(() => new Map(match.players.map((p) => [p.id, p])), [match]);
  const nm = (id: string | null) => (id ? byId.get(id)?.name ?? id : 'nobody');
  const initial = (id: string) => (byId.get(id)?.name ?? '?')[0];

  const events = useMemo(() => {
    const e: { t: number; kind: 'cast' | 'kill' | 'spike'; i: number; text: string }[] = [];
    round.casts.forEach((c, i) => e.push({ t: c.t, kind: 'cast', i, text: `${nm(c.player)} cast ${c.ability}` }));
    round.kills.forEach((k, i) => e.push({ t: k.t, kind: 'kill', i, text: `${nm(k.killer)} killed ${nm(k.victim)} (${k.weapon})` }));
    if (round.spike) e.push({ t: round.spike.t, kind: 'spike', i: 0, text: `${nm(round.spike.by)} planted on ${round.spike.site}` });
    return e.sort((a, b) => a.t - b.t);
  }, [round, byId]); // eslint-disable-line react-hooks/exhaustive-deps

  const detail = (() => {
    if (!sel) return 'Select a marker or an event to see details.';
    if (sel.kind === 'pos') {
      const p = round.positions[sel.i];
      const pl = byId.get(p.player);
      return `${pl?.name} (${pl?.agent}, ${pl?.team}) · position about 20 s into the round · ${p.alive ? 'alive' : 'already dead by 20 s'}${round.operator.home === p.player || round.operator.away === p.player ? ' · held the Operator' : ''}.`;
    }
    if (sel.kind === 'cast') {
      const c = round.casts[sel.i];
      return `${nm(c.player)} · ${c.ability} (${c.category}) · cast from this spot at ${c.t.toFixed(1)} s. Where it landed is not recorded.`;
    }
    if (sel.kind === 'kill') {
      const k = round.kills[sel.i];
      return `${nm(k.killer)} killed ${nm(k.victim)} with ${k.weapon} at ${k.t.toFixed(1)} s. The ✕ is the victim; the dashed line runs from where the killer stood.`;
    }
    const s = round.spike!;
    return `${nm(s.by)} planted on site ${s.site} at ${s.t.toFixed(1)} s. ${s.outcome === 'detonated' ? 'The spike detonated.' : 'The spike was defused.'}`;
  })();

  const sidePill = round.homeSide === 'attack' ? 'Attack' : 'Defence';
  const half = round.half === 3 ? 'Overtime' : round.half === 1 ? '1st half' : '2nd half';
  const toggles: ['pos' | 'cast' | 'kill' | 'spike', string][] = [['pos', 'Positions'], ['cast', 'Ability casts'], ['kill', 'Kills'], ['spike', 'Spike']];

  return (
    <Card
      id="round-minimap"
      tabIndex={-1}
      aria-label={`Round ${round.n} minimap`}
      title={`Round ${round.n} minimap`}
      aside={<span className="muted small">{half} · {sidePill} · {round.winner === 'home' ? 'won ✓' : 'lost ✗'} · {END_TEXT[round.endReason]}</span>}
    >
      <p className="muted small round-meta">
        First death: <strong>{nm(round.firstDeath)}</strong> · Operator: home <strong>{nm(round.operator.home)}</strong>, opponent <strong>{nm(round.operator.away)}</strong>
        {round.spike ? <> · Spike planted on <strong>{round.spike.site}</strong> at {round.spike.t.toFixed(0)} s</> : ' · Spike not planted'}
      </p>
      <div className="toggles no-print">
        {toggles.map(([k, label]) => (
          <label key={k} className="check">
            <input type="checkbox" checked={show[k]} onChange={() => setShow({ ...show, [k]: !show[k] })} /> {label}
          </label>
        ))}
      </div>
      <div className="minimap-split">
        <MapView map={map} caption="Dots only: positions exist when something happens, not as movement.">
          {(z) => (
            <>
              {show.spike && round.spike && (
                <g
                  transform={`translate(${round.spike.x * 1000} ${round.spike.y * 1000})`}
                  className={`mk-spike ${sel?.kind === 'spike' ? 'sel' : ''}`}
                  tabIndex={0} role="button" aria-label={`Spike planted on ${round.spike.site} at ${round.spike.t.toFixed(0)} seconds`}
                  onClick={() => setSel({ kind: 'spike', i: 0 })}
                  onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), setSel({ kind: 'spike', i: 0 }))}
                >
                  <polygon points={`0,${-17 / z} ${17 / z},0 0,${17 / z} ${-17 / z},0`} strokeWidth={3 / z} />
                  <text textAnchor="middle" dy={5 / z} fontSize={15 / z} fontWeight={800}>P</text>
                </g>
              )}
              {show.pos && round.positions.map((p, i) => {
                if (p.x === null || p.y === null) return null; // unknown position: not drawn
                const team = byId.get(p.player)?.team ?? 'home';
                const r = 17 / z;
                const op = round.operator.home === p.player || round.operator.away === p.player;
                return (
                  <g
                    key={p.player}
                    transform={`translate(${p.x * 1000} ${p.y * 1000})`}
                    className={`mk mk-${team} ${p.alive ? '' : 'dead'} ${sel?.kind === 'pos' && sel.i === i ? 'sel' : ''}`}
                    tabIndex={0} role="button"
                    aria-label={`${nm(p.player)}, ${team} team, ${p.alive ? 'alive' : 'dead'} at 20 seconds${op ? ', holding the Operator' : ''}`}
                    onClick={() => setSel({ kind: 'pos', i })}
                    onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), setSel({ kind: 'pos', i }))}
                  >
                    {op && <circle r={r * 1.45} className="op-ring" strokeWidth={2.5 / z} />}
                    <circle r={r} strokeWidth={2.5 / z} />
                    <text textAnchor="middle" dy={r * 0.38} fontSize={r * 1.1} fontWeight={700}>{initial(p.player)}</text>
                  </g>
                );
              })}
              {show.cast && round.casts.map((c, i) => {
                const team = byId.get(c.player)?.team ?? 'home';
                const s = 11 / z;
                return (
                  <g
                    key={`c${i}`}
                    transform={`translate(${c.x * 1000} ${c.y * 1000})`}
                    className={`mk-cast mk-${team} ${sel?.kind === 'cast' && sel.i === i ? 'sel' : ''}`}
                    tabIndex={0} role="button" aria-label={`${nm(c.player)} cast ${c.ability} at ${c.t.toFixed(0)} seconds`}
                    onClick={() => setSel({ kind: 'cast', i })}
                    onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), setSel({ kind: 'cast', i }))}
                  >
                    <rect x={-s} y={-s} width={s * 2} height={s * 2} strokeWidth={2.5 / z} />
                  </g>
                );
              })}
              {show.kill && round.kills.map((k, i) => k.kx == null || k.ky == null || k.x === null || k.y === null ? null : (
                <line
                  key={`kl${i}`}
                  x1={k.kx * 1000} y1={k.ky * 1000} x2={k.x * 1000} y2={k.y * 1000}
                  className={`kill-line ${sel?.kind === 'kill' && sel.i === i ? 'sel' : ''}`}
                  strokeWidth={(sel?.kind === 'kill' && sel.i === i ? 4 : 2) / z}
                  strokeDasharray={`${8 / z} ${5 / z}`}
                  aria-hidden="true"
                />
              ))}
              {show.kill && round.kills.map((k, i) => {
                if (k.x === null || k.y === null) return null;
                const s = 13 / z;
                return (
                  <g
                    key={`k${i}`}
                    transform={`translate(${k.x * 1000} ${k.y * 1000})`}
                    className={`mk-kill ${sel?.kind === 'kill' && sel.i === i ? 'sel' : ''}`}
                    tabIndex={0} role="button" aria-label={`${nm(k.killer)} killed ${nm(k.victim)} at ${k.t.toFixed(0)} seconds`}
                    onClick={() => setSel({ kind: 'kill', i })}
                    onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), setSel({ kind: 'kill', i }))}
                  >
                    <path d={`M${-s} ${-s}L${s} ${s}M${s} ${-s}L${-s} ${s}`} strokeWidth={5 / z} />
                  </g>
                );
              })}
            </>
          )}
        </MapView>
        <div>
          <p className="detail" role="status" aria-live="polite">{detail}</p>
          <h3>Events in order</h3>
          <ol className="events">
            {events.map((e) => (
              <li key={`${e.kind}${e.i}`}>
                <button className={`linkbtn ${sel?.kind === e.kind && sel.i === e.i ? 'on' : ''}`} onClick={() => setSel({ kind: e.kind, i: e.i })}>
                  <span className="t">{e.t.toFixed(0)}s</span> {e.kind === 'kill' ? '✕' : e.kind === 'spike' ? '◆' : '■'} {e.text}
                </button>
              </li>
            ))}
          </ol>
        </div>
      </div>
      <h3>Legend</h3>
      <ul className="legend small">
        <li><span className="swatch home" /> Home team</li>
        <li><span className="swatch away" /> Opponent</li>
        <li><strong>●</strong> letter = player initial; faded = dead by 20 s</li>
        <li><span className="ring-op" /> gold ring = held the Operator</li>
        <li>■ ability cast point (cast from, not landing)</li>
        <li>✕ kill (victim position); dashed line from the killer</li>
        <li>◆ P = spike plant</li>
      </ul>
      <ul className="legend small">
        {match.players.map((p) => <li key={p.id}><strong>{p.name[0]}</strong> {p.name} ({p.agent}, {p.team})</li>)}
      </ul>
    </Card>
  );
}
