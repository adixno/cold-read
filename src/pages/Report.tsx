import './pages.css';
import './report.css';
import type { MapInfo, OpponentInfo, ScoutingFile, Side } from '../types';
import { CATEGORY_LABELS } from '../types';
import { useForcedEmpty, useIndex, useJson } from '../lib/data';
import { filterSpots, sortByImportance, DEFAULT_FILTERS, type FilteredSpot } from '../lib/filters';
import { LABELS, pct, plural } from '../lib/format';
import { effectiveMap } from '../lib/maps';
import { holdSentence, holdTable } from '../lib/operator';
import { useParamSetter } from '../lib/params';
import { MapCanvas, useMapSize } from '../board/MapCanvas';
import { fanOut } from '../board/relax';
import { Empty, ErrorBox, LabelBadge, Loading, PageHeader } from '../components/ui';

/**
 * Every spot on the printed map (design doc §7.5): its label shape with the round count inside, as the Before map
 * shows habits, so each number stays on its own spot. Spots at one callout are fanned out around it (`fanOut`).
 */
function ReportMarks({ spots }: { spots: FilteredSpot[] }) {
  const size = useMapSize();
  const fan = size ? fanOut(spots.map((f) => ({ id: f.spot.id, x: f.spot.x, y: f.spot.y })), size) : {};
  return (
    <>
      {spots.map((f) => (
        <span key={f.spot.id} className={`rm ${f.spot.label}`} style={{ left: `${f.spot.x * 100}%`, top: `${f.spot.y * 100}%`, transform: fan[f.spot.id] ? `translate(${fan[f.spot.id].dx}px, ${fan[f.spot.id].dy}px)` : undefined }}
          role="img" aria-label={`${f.spot.name}, ${LABELS[f.spot.label].text}, ${plural(f.rounds, 'round')}`}>
          <span className="rm-n cond" aria-hidden="true">{f.rounds}</span>
        </span>
      ))}
    </>
  );
}

/** More rows than this would push an A4 sheet onto a second page (measured on demo Haven: 976 of 1032 px with 7 rows; e2e checks every sheet fits). */
const MAX_HABITS = 8;

function ReportSheet({ opp, map }: { opp: OpponentInfo; map: MapInfo }) {
  const index = useIndex();
  const { data, error, loading, retry } = useJson<ScoutingFile>(`scouting/${opp.id}_${map.id}.json`);
  const forcedEmpty = useForcedEmpty();
  if (loading) return <Loading what={`the ${map.name} brief`} />;
  if (error) return <ErrorBox message={error} onRetry={retry} />;
  if (!data || forcedEmpty) return <Empty title={`No data for ${map.name}`} body={`No earlier games for ${opp.name} on ${map.name}.`} />;

  const sheetFilters = { ...DEFAULT_FILTERS, category: 'all' as const };
  const sides: Side[] = ['defence', 'attack'];
  const perSide = Object.fromEntries(sides.map((s) => [s, filterSpots(data.spots, s, sheetFilters, data.roster)])) as Record<Side, FilteredSpot[]>;
  const all = sides.flatMap((s) => perSide[s]);
  const habits = all.filter((f) => f.spot.label === 'habit').sort(sortByImportance);
  const counts = { habit: 0, standard: 0, too_few: 0 };
  for (const f of all) counts[f.spot.label]++;
  const op = [...data.operator.players].sort((a, b) => (b.byMap[map.id]?.share ?? 0) - (a.byMap[map.id]?.share ?? 0)).filter((p) => (p.byMap[map.id]?.rounds ?? 0) > 0).slice(0, 3);
  const hold = holdSentence(holdTable(data.operator.holds.filter((h) => h.side === 'defence')), 't0_20', 'on defence');
  const noHabit = data.rule.minRounds === null;

  return (
    <article className="report-page" aria-label={`${opp.name} on ${map.name}`}>
      <header className="rp-head">
        <div>
          <h2>{opp.name}: {map.name}</h2>
          <p className="rp-meta">{data.gamesOnMap} earlier {data.gamesOnMap === 1 ? 'game' : 'games'} on this map · {plural(data.rounds.defence, 'defence round')} · {plural(data.rounds.attack, 'attack round')}</p>
        </div>
        <span className="rp-src">{index.demo ? 'Demo data' : 'GRID data, local only'}</span>
      </header>

      {noHabit && <p className="rp-note">Only {data.gamesOnMap} earlier {data.gamesOnMap === 1 ? 'game' : 'games'} on this map, so every spot is labelled “Too few rounds”. Prepare for the map, and check early in the match.</p>}

      <div className="rp-maps">
        {sides.map((s) => (
          <figure key={s}>
            <figcaption>{s === 'defence' ? 'Defence' : 'Attack'}: {plural(perSide[s].length, 'spot')}</figcaption>
            <MapCanvas mapId={map.id}>
              <ReportMarks spots={perSide[s]} />
            </MapCanvas>
          </figure>
        ))}
      </div>
      <p className="rp-key">
        <LabelBadge label="habit" showCount={false} /> {counts.habit}
        <LabelBadge label="standard" showCount={false} /> {counts.standard}
        <LabelBadge label="too_few" showCount={false} /> {counts.too_few}
        <span>The number in each spot is its rounds. Spots are where the player stood when they used the ability.</span>
      </p>

      <section>
        <h3>Their habits{habits.length > MAX_HABITS ? ` (top ${MAX_HABITS} of ${habits.length})` : ''}</h3>
        {habits.length === 0 ? <p className="muted">No spot clearly differs from the league on this map.</p> : (
          <div className="tscroll"><table className="dtable rp-table">
            <thead><tr><th scope="col">Spot</th><th scope="col">Side</th><th scope="col">Utility</th><th scope="col" className="num">Them</th><th scope="col" className="num">League</th><th scope="col" className="num">Rounds</th></tr></thead>
            <tbody>
              {habits.slice(0, MAX_HABITS).map((f) => (
                <tr key={f.spot.id}>
                  <th scope="row">{f.spot.name}</th><td>{f.spot.side === 'defence' ? 'Defence' : 'Attack'}</td><td>{CATEGORY_LABELS[f.spot.category].split(' (')[0]}</td>
                  <td className="num cond">{pct(f.share)}</td><td className="num cond">{pct(f.leagueShare)}</td><td className="num cond">{f.rounds}</td>
                </tr>
              ))}
            </tbody>
          </table></div>
        )}
      </section>

      <div className="rp-cols">
        <section>
          <h3>Operator</h3>
          {op.length === 0 && <p>No Operator rounds on this map.</p>}
          <ul>
            {hold && <li>{hold}</li>}
            {op.map((p) => (
              <li key={p.name}>{p.name} ({p.agent}): {pct(p.byMap[map.id]?.share ?? 0)} of rounds on this map ({plural(p.byMap[map.id]?.rounds ?? 0, 'round')}). Attack {pct(p.attackShare)}, defence {pct(p.defenceShare)} across all maps.</li>
            ))}
          </ul>
          <p className="muted">The team buys an Operator in {pct(data.operator.teamRate.attack)} of attack and {pct(data.operator.teamRate.defence)} of defence rounds. Counts of past rounds, not a prediction.</p>
        </section>
        <section>
          <h3>Standard: don't over-prepare</h3>
          {data.standard.length === 0 ? <p className="muted">Nothing with enough rounds.</p> : (
            <ul>{data.standard.slice(0, 4).map((s) => <li key={s}>{s}</li>)}</ul>
          )}
        </section>
      </div>
      <section>
        <h3>Games behind this page</h3>
        <p>{data.games.map((g) => `G${g.g} ${g.result} ${g.score} vs ${g.vs}`).join(' · ')}</p>
      </section>
      <p className="rp-foot">Cold Read · {index.demo ? 'fabricated demo data' : 'local GRID data, not for redistribution'} · every figure shows its round count · prep and review only, not for use during a match.</p>
    </article>
  );
}

export default function Report() {
  const index = useIndex();
  const [params] = useParamSetter();
  const oppId = params.get('opp') ?? index.opponents[0].id;
  const opp = index.opponents.find((o) => o.id === oppId) ?? index.opponents[0];
  const mapSel = effectiveMap(index, opp.id, params.get('map'));
  const maps = mapSel === 'all' ? index.maps.filter((m) => (opp.gamesOnMap[m.id] ?? 0) > 0) : index.maps.filter((m) => m.id === mapSel);
  return (
    <div className="doc wide report">
      <PageHeader
        title="Scouting report"
        sub="One A4 page per map. Choose the opponent and the map in the top bar; Print, then “Save as PDF”, gives a file."
        actions={<button type="button" className="btn primary cut" onClick={() => window.print()}>Print this brief</button>}
      />
      <div className="rp-sheets">
        {(maps.length ? maps : index.maps.slice(0, 1)).map((m) => <ReportSheet key={`${opp.id}-${m.id}`} opp={opp} map={m} />)}
      </div>
    </div>
  );
}
