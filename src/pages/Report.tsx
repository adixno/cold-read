import type { MapInfo, OpponentInfo, ScoutingFile, Side } from '../types';
import { CATEGORY_LABELS } from '../types';
import { useForcedEmpty, useIndex, useJson } from '../lib/data';
import { filterSpots, sortByImportance, DEFAULT_FILTERS } from '../lib/filters';
import { pct } from '../lib/format';
import { effectiveMap } from '../lib/maps';
import { useParamSetter } from '../lib/params';
import { BeforeLegend } from '../components/Legends';
import { MapView } from '../components/MapView';
import { MapPicker, OpponentPicker } from '../components/Pickers';
import { SpotMarker } from '../components/SpotMarker';
import { TeamLogo } from '../components/TeamLogo';
import { Empty, ErrorBox, LabelBadge, Loading, PageHeader } from '../components/ui';

function ReportSheet({ opp, map }: { opp: OpponentInfo; map: MapInfo }) {
  const index = useIndex();
  const { data, error, loading, retry } = useJson<ScoutingFile>(`scouting/${opp.id}_${map.id}.json`);
  const forcedEmpty = useForcedEmpty();
  if (loading) return <Loading what={`${map.name} brief`} />;
  if (error) return <ErrorBox message={error} onRetry={retry} />;
  if (!data || forcedEmpty) return <Empty title={`No data for ${map.name}`} />;

  const sheetFilters = { ...DEFAULT_FILTERS, category: 'all' as const };
  const sides: Side[] = ['defence', 'attack'];
  const perSide = Object.fromEntries(sides.map((s) => [s, filterSpots(data.spots, s, sheetFilters, data.roster)])) as Record<Side, ReturnType<typeof filterSpots>>;
  const all = sides.flatMap((s) => perSide[s]);
  const habits = all.filter((f) => f.spot.label === 'habit').sort(sortByImportance);
  const counts = { habit: 0, standard: 0, too_few: 0 };
  for (const f of all) counts[f.spot.label]++;
  const op = [...data.operator.players].sort((a, b) => (b.byMap[map.id]?.share ?? 0) - (a.byMap[map.id]?.share ?? 0)).slice(0, 3);
  const noHabit = data.rule.minRounds === null;

  return (
    <article className="report-page">
      <header className="report-head">
        <div className="inline-logo">
          <TeamLogo brand={opp} size={34} />
          <div>
            <h2>{opp.name}: {map.name}</h2>
            <p className="muted">{data.gamesOnMap} earlier {data.gamesOnMap === 1 ? 'game' : 'games'} on this map · {data.rounds.defence} defence rounds · {data.rounds.attack} attack rounds</p>
          </div>
        </div>
        <span className="demo-chip">{index.demo ? 'DEMO DATA' : 'GRID DATA · LOCAL ONLY'}</span>
      </header>

      {noHabit && (
        <p className="notice">Only {data.gamesOnMap} earlier {data.gamesOnMap === 1 ? 'game' : 'games'} on this map, so every spot is labelled “Too few rounds”. Prepare for the map, and check early in the match.</p>
      )}
      <p className="small">
        <strong>{all.length}</strong> spots: <LabelBadge label="habit" showCount={false} /> {counts.habit} · <LabelBadge label="standard" showCount={false} /> {counts.standard} · <LabelBadge label="too_few" showCount={false} /> {counts.too_few}
      </p>

      <div className="report-maps">
        {sides.map((s) => (
          <MapView key={s} map={map} interactive={false} caption={`${s === 'defence' ? 'Defence' : 'Attack'}: all utility (heat = share of rounds)`}
            heat={perSide[s].map((f) => ({ x: f.spot.x, y: f.spot.y, v: f.share }))}>
            {(z) => perSide[s].filter((f) => f.spot.label === 'habit').map((f) => (
              <SpotMarker key={f.spot.id} x={f.spot.x} y={f.spot.y} label="habit" name={f.spot.name} rounds={f.rounds} zoom={z} />
            ))}
          </MapView>
        ))}
      </div>
      <BeforeLegend compact />

      <h3>Their habits</h3>
      {habits.length === 0 ? <p className="muted">No spot clearly differs from the league on this map.</p> : (
        <table className="table compact">
          <thead><tr><th>Spot</th><th>Side</th><th>Utility</th><th>Label</th><th className="num">Opponent</th><th className="num">League</th><th className="num">Rounds</th></tr></thead>
          <tbody>
            {habits.slice(0, 10).map((f) => (
              <tr key={f.spot.id}>
                <td>{f.spot.name}</td><td>{f.spot.side}</td><td>{CATEGORY_LABELS[f.spot.category].split(' (')[0]}</td>
                <td><LabelBadge label="habit" showCount={false} /></td>
                <td className="num">{pct(f.share)}</td><td className="num">{pct(f.leagueShare)}</td><td className="num">{f.rounds}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}

      <div className="report-cols">
        <div>
          <h3>Operator (descriptive)</h3>
          <ul className="plain small">
            {op.map((p) => (
              <li key={p.name}>{p.name} ({p.agent}): {pct(p.byMap[map.id]?.share ?? 0)} of rounds on this map ({p.byMap[map.id]?.rounds ?? 0} rounds). Attack {pct(p.attackShare)}, defence {pct(p.defenceShare)} across all maps.</li>
            ))}
          </ul>
          <p className="small muted">Team buys an Operator in {pct(data.operator.teamRate.attack)} of attack and {pct(data.operator.teamRate.defence)} of defence rounds.</p>
        </div>
        <div>
          <h3>Standard: don't over-prep</h3>
          {data.standard.length === 0 ? <p className="muted">Nothing with enough rounds.</p> : (
            <ul className="plain small">{data.standard.slice(0, 4).map((s) => <li key={s}>{s}</li>)}</ul>
          )}
        </div>
      </div>
      <h3>Games behind this page</h3>
      <p className="small">{data.games.map((g) => `G${g.g} ${g.result} ${g.score} vs ${g.vs}`).join(' · ')}</p>
      <p className="muted small report-foot">Cold Read · {index.demo ? 'fabricated demo data' : 'local GRID data, not for redistribution'} · every figure shows its round count · prep and review use only, not for use during a match.</p>
    </article>
  );
}

export default function Report() {
  const index = useIndex();
  const [params, set] = useParamSetter();
  const oppId = params.get('opp') ?? index.opponents[0].id;
  const opp = index.opponents.find((o) => o.id === oppId) ?? index.opponents[0];
  const mapSel = effectiveMap(index, opp.id, params.get('map'));
  const maps = mapSel === 'all' ? index.maps.filter((m) => (opp.gamesOnMap[m.id] ?? 0) > 0) : index.maps.filter((m) => m.id === mapSel);
  return (
    <>
      <PageHeader
        title="Scouting report"
        sub="One A4 page per map. Use Print, then choose “Save as PDF” if you want a file."
        actions={<button className="btn primary" onClick={() => window.print()}>Print</button>}
      />
      <div className="controls no-print">
        <OpponentPicker opponents={index.opponents} value={opp.id} onChange={(id) => set({ opp: id })} />
        <MapPicker maps={index.maps} games={opp.gamesOnMap} value={mapSel} onChange={(id) => set({ map: id })} allowAll />
      </div>
      {(maps.length ? maps : index.maps.slice(0, 1)).map((m) => <ReportSheet key={`${opp.id}-${m.id}`} opp={opp} map={m} />)}
    </>
  );
}
