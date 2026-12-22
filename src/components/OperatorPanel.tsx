import { useState } from 'react';
import type { MapInfo, Operator } from '../types';
import { pct } from '../lib/format';
import { GroupedBars } from './Charts';
import { Bar, Card, Segmented } from './ui';

export function OperatorPanel({ operator, map, maps }: { operator: Operator; map: MapInfo; maps: MapInfo[] }) {
  const [scope, setScope] = useState<'map' | 'all'>('map');
  const sorted = [...operator.players].sort((a, b) => b.share - a.share);
  const [aName, setA] = useState(sorted[0]?.name ?? '');
  const [bName, setB] = useState(sorted[1]?.name ?? '');
  const a = operator.players.find((p) => p.name === aName) ?? sorted[0];
  const b = operator.players.find((p) => p.name === bName) ?? sorted[1];

  const rows = operator.players
    .map((p) => ({
      name: p.name, agent: p.agent,
      share: scope === 'map' ? p.byMap[map.id]?.share ?? 0 : p.share,
      rounds: scope === 'map' ? p.byMap[map.id]?.rounds ?? 0 : p.rounds,
    }))
    .sort((x, y) => y.share - x.share);

  const canCompare = operator.players.length >= 2 && !!a && !!b;
  const metrics = (p: NonNullable<typeof a>) => [
    { label: 'All maps', v: p.share },
    { label: 'Attack', v: p.attackShare },
    { label: 'Defence', v: p.defenceShare },
    ...maps.map((m) => ({ label: m.name, v: p.byMap[m.id]?.share ?? 0 })),
  ];

  return (
    <Card
      title="Operator"
      aside={<div className="no-print"><Segmented value={scope} onChange={setScope} label="Operator scope" options={[{ id: 'map', label: map.name }, { id: 'all', label: 'All maps' }]} /></div>}
    >
      <p className="muted small">
        Who held the Operator after the buy phase, and in what share of rounds.
        Team buys an Operator in {pct(operator.teamRate.attack)} of attack rounds and {pct(operator.teamRate.defence)} of defence rounds
        ({operator.totalRounds} rounds, all maps). Descriptive only: no angle or position claims.
      </p>
      <div className="tscroll" tabIndex={0} role="region" aria-label="Operator players">{/* scrolls inside on narrow screens instead of clipping */}
      <table className="table">
        <thead><tr><th>Player</th><th>Agent</th><th>Share of rounds</th><th className="num">Rounds on Op</th></tr></thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.name}>
              <td>{r.name}</td><td>{r.agent}</td>
              <td className="barcell"><Bar value={r.share} max={0.6} label={`${r.name}: ${pct(r.share)}`} /><span>{pct(r.share)}</span></td>
              <td className="num">{r.rounds}</td>
            </tr>
          ))}
        </tbody>
      </table>
      </div>

      {operator.players.length === 0 && <p className="muted">No Operator rounds recorded for this team in the data (0 of {operator.totalRounds} rounds).</p>}
      {operator.players.length === 1 && <p className="muted small">Only one player held the Operator, so there is nobody to compare with.</p>}
      {canCompare && a && b && <details className="no-print-open">
      <summary>Compare two players across maps and sides</summary>
      <div className="filters no-print">
        <label>Player A<select value={a.name} onChange={(e) => setA(e.target.value)}>{operator.players.map((p) => <option key={p.name} value={p.name}>{p.name} ({p.agent})</option>)}</select></label>
        <label>Player B<select value={b.name} onChange={(e) => setB(e.target.value)}>{operator.players.map((p) => <option key={p.name} value={p.name}>{p.name} ({p.agent})</option>)}</select></label>
      </div>
      <GroupedBars
        title="Share of rounds on the Operator"
        max={0.7}
        rows={metrics(a).map((m, i) => ({ label: m.label, values: [m.v, metrics(b)[i]!.v] }))}
        series={[{ name: `${a.name} (${a.agent})`, color: 'var(--t1)' }, { name: `${b.name} (${b.agent})`, color: 'var(--t3)' }]}
      />
      </details>}

      <details className="no-print-open">
        <summary>Per-map breakdown (share and rounds)</summary>
        <div className="tscroll" tabIndex={0} role="region" aria-label="Operator share per map">
        <table className="table">
          <thead><tr><th>Player</th>{maps.map((m) => <th key={m.id} className="num">{m.name}</th>)}</tr></thead>
          <tbody>
            {operator.players.map((p) => (
              <tr key={p.name}>
                <td>{p.name}</td>
                {maps.map((m) => <td key={m.id} className="num">{pct(p.byMap[m.id]?.share ?? 0)} <span className="muted">({p.byMap[m.id]?.rounds ?? 0} rds)</span></td>)}
              </tr>
            ))}
          </tbody>
        </table>
        </div>
      </details>
    </Card>
  );
}
