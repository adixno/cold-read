import './before.css';
import { useState } from 'react';
import type { MapInfo, OperatorHold, Side } from '../types';
import { MapCanvas } from '../board/MapCanvas';
import { Card, Segmented } from '../components/ui';
import { pct, plural } from '../lib/format';
import { holders, holdSentence, holdTable, WINDOWS, type Window } from '../lib/operator';

const MAX_SPOTS = 6;

/** Where an opponent's Operator player stands, by time in the round: a dot per round on the map, and the counts per callout. */
export function OperatorMap({ holds, side, map, team }: { holds: OperatorHold[]; side: Side; map: MapInfo; team: string }) {
  const [time, setTime] = useState<Window>('t0_20');
  const [chosen, setChosen] = useState('');
  const own = holds.filter((h) => h.side === side);
  const players = holders(own);
  const player = players.some((p) => p.player === chosen) ? chosen : players[0]?.player; // another side or map may have another holder
  const table = holdTable(own, player);
  const where = side === 'defence' ? 'on defence' : 'on attack';
  const title = `Where they hold the Operator ${where}`;
  if (!table) return <Card className="opmap" title={title}><p className="muted">{team} never held an Operator {where} on {map.name} in these games.</p></Card>;
  const dots = own.filter((h) => h.player === player && h.time === time);
  const rest = table.spots.slice(MAX_SPOTS);
  const cls = (w: Window) => `num${w === time ? ' now' : ''}`;
  return (
    <Card className="opmap" title={title}>
      <div className="opmap-body">
        <MapCanvas mapId={map.id}>
          {dots.map((h) => <span key={`${h.g}-${h.r}`} className="opdot" aria-hidden="true" title={`Game ${h.g}, round ${h.r}: ${h.spot}`} style={{ left: `${h.x * 100}%`, top: `${h.y * 100}%` }} />)}
        </MapCanvas>
        <div>
          <div className="pick">
            <label>Player<select value={player} onChange={(e) => setChosen(e.target.value)}>{players.map((p) => <option key={p.player} value={p.player}>{p.player} ({plural(p.rounds, 'round')})</option>)}</select></label>
            <Segmented<Window> value={time} onChange={setTime} label="Time in round, Operator map" options={WINDOWS} />
          </div>
          <p className="lead" role="status">{holdSentence(table, time, where) ?? `${table.player} was never seen with it at this point in the round.`}</p>
          <p className="muted small">One dot per round. Counts of past rounds, not a prediction. We follow whoever had the Operator when the buy phase ended, until they died. A round counts in a time window only if the match data recorded a position then.</p>
          <div className="tscroll" tabIndex={0} role="region" aria-label="Operator places by time in round">
            <table className="table">
              <thead><tr><th scope="col">Place</th>{WINDOWS.map((w) => <th key={w.id} scope="col" className={cls(w.id)}>{w.label}</th>)}</tr></thead>
              <tbody>
                {table.spots.slice(0, MAX_SPOTS).map((s) => (
                  <tr key={s.spot}><th scope="row">{s.spot}</th>{WINDOWS.map((w) => (
                    <td key={w.id} className={cls(w.id)}>{s.n[w.id] === 0 ? <span className="muted">0</span> : <><b>{s.n[w.id]}</b> <span className="muted">({pct(s.n[w.id] / table.totals[w.id])})</span></>}</td>))}</tr>
                ))}
                {rest.length > 0 && <tr><th scope="row" className="muted">{plural(rest.length, 'other place')}</th>{WINDOWS.map((w) => <td key={w.id} className={cls(w.id)}>{rest.reduce((a, s) => a + s.n[w.id], 0)}</td>)}</tr>}
                <tr><th scope="row" className="muted">Rounds seen with it</th>{WINDOWS.map((w) => <td key={w.id} className={cls(w.id)}>{table.totals[w.id]}</td>)}</tr>
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </Card>
  );
}
