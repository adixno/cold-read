import './pages.css';
import { Link } from 'react-router-dom';
import { CATEGORY_LABELS, type Category, type MatchFile, type ScoutingFile } from '../types';
import { useIndex, useJson } from '../lib/data';
import { fmtDate } from '../lib/format';
import { buildFindings } from '../lib/summary';
import { PageHeader } from '../components/ui';

/**
 * QA page (design doc §7.7): every state, every filter combination, and the loading, error and empty states, one click
 * each. Linked only from the footer.
 */
export default function DemoGuide() {
  const index = useIndex();
  const pages = [['/', 'Home'], ['/before', 'Before the match'], ['/after', 'After the match'], ['/report', 'Scouting report'], ['/methodology', 'Method'], ['/track-record', 'Track record']];
  // featured sample: the opponent + map with the most earlier games, so every recipe has data behind it
  let fo = index.opponents[0]!, fm = index.maps[0]!, best = -1;
  for (const o of index.opponents) for (const m of index.maps) if ((o.gamesOnMap[m.id] ?? 0) > best) { best = o.gamesOnMap[m.id] ?? 0; fo = o; fm = m; }
  const other = index.opponents.find((o) => o.id !== fo.id && (o.gamesOnMap[fm.id] ?? 0) > 0) ?? fo;
  let thin: { opp: string; map: string } | null = null;
  for (const o of index.opponents) for (const m of index.maps) if (!thin && (o.gamesOnMap[m.id] ?? 0) > 0 && (o.gamesOnMap[m.id] ?? 0) < 3) thin = { opp: o.id, map: m.id };
  const noGames = index.maps.find((m) => !fo.gamesOnMap[m.id]);
  const sf = useJson<ScoutingFile>(`scouting/${fo.id}_${fm.id}.json`, false).data;
  const sp = sf?.spots.find((q) => q.side === 'defence') ?? sf?.spots[0];
  const player = sf?.roster[0]?.name ?? 'Nova';
  const agent = sp?.casts[0]?.agent ?? sf?.roster[0]?.agent ?? 'Killjoy';
  const b = `/before?opp=${fo.id}&map=${fm.id}`;
  const recipes: [string, string, string][] = [
    ['Default view', 'Defence sentinel utility, all players.', b],
    ['Sentinel setups only', 'Placed and left: trips, cameras, turrets.', `${b}&side=defence&cat=sentinel&use=setup`],
    ['Sentinel used in the moment', 'Fired abilities such as Neural Theft or Healing Orb.', `${b}&side=defence&cat=sentinel&use=used`],
    ['Attack smokes, 20–40 s', 'Utility and one time bucket.', `${b}&side=attack&cat=smoke&time=t20_40`],
    ['Two time buckets', 'Buy phase and 0–20 s together.', `/before?opp=${other.id}&map=${fm.id}&side=defence&cat=recon&time=buy,t0_20`],
    ['One player', `${player}'s spots only.`, `${b}&side=defence&cat=sentinel&player=${encodeURIComponent(player)}`],
    ['One agent', `Every ${agent} on the roster.`, `${b}&side=defence&cat=all&agent=${encodeURIComponent(agent)}`],
    ['All utility at once', 'Every category on one map.', `${b}&side=attack&cat=all`],
    ['League layer', 'Where the league uses the same utility.', `${b}&view=league`],
    ['Them and the league', 'Both layers at once.', `${b}&view=both`],
    ['A spot selected', 'The rounds behind one spot, on the map and in the table.', `${b}&side=defence&cat=all${sp ? `&spot=${sp.id}` : ''}`],
    ['Filters that leave nothing', 'The empty sentence and Reset filters.', `${b}&player=Nobody`],
    ...(thin ? [['Thin history', 'Few earlier games: every spot reads “Too few rounds”.', `/before?opp=${thin.opp}&map=${thin.map}&side=defence&cat=all`] as [string, string, string]] : []),
    ...(noGames ? [['A map with no games', `${noGames.name} by URL: the no-games sentence.`, `/before?opp=${fo.id}&map=${noGames.id}`] as [string, string, string]] : []),
  ];
  return (
    <div className="doc wide guide">
      <PageHeader title={index.demo ? 'Demo guide' : 'Use cases'} sub={`Every state of the prototype, one click away. ${index.demo ? 'All data is fabricated.' : 'Built from the local GRID data.'}`} />

      <section className="doc-sec">
        <h2>Before the match: every opponent and map</h2>
        <p className="muted">Five or more games give full labels, three or four allow them with more rounds, under three are always “Too few rounds”.</p>
        <div className="tscroll">
          <table className="dtable">
            <thead><tr><th scope="col">Opponent</th><th scope="col">Map</th><th scope="col" className="num">Games</th><th scope="col">Open</th></tr></thead>
            <tbody>
              {index.opponents.flatMap((o) => index.maps.filter((m) => o.gamesOnMap[m.id]).map((m) => (
                <tr key={o.id + m.id}>
                  <th scope="row">{o.name}</th><td>{m.name}</td><td className="num cond">{o.gamesOnMap[m.id]}</td>
                  <td className="links"><Link to={`/before?opp=${o.id}&map=${m.id}&side=defence`}>Defence</Link><Link to={`/before?opp=${o.id}&map=${m.id}&side=attack`}>Attack</Link></td>
                </tr>
              )))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="doc-sec">
        <h2>Before the match: every utility on each side ({fo.name}, {fm.name})</h2>
        <div className="tscroll">
          <table className="dtable">
            <thead><tr><th scope="col">Utility</th><th scope="col">Defence</th><th scope="col">Attack</th></tr></thead>
            <tbody>
              {(Object.keys(CATEGORY_LABELS) as Category[]).map((c) => (
                <tr key={c}>
                  <th scope="row">{CATEGORY_LABELS[c]}</th>
                  {(['defence', 'attack'] as const).map((s) => (
                    <td key={s} className="links">
                      <Link to={`${b}&side=${s}&cat=${c}`}>All</Link>
                      {c === 'sentinel' && <><Link to={`${b}&side=${s}&cat=${c}&use=setup`}>Setup</Link><Link to={`${b}&side=${s}&cat=${c}&use=used`}>Used</Link></>}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="doc-sec">
        <h2>Before the match: filter recipes</h2>
        <ul className="recipes">{recipes.map(([t, what, to]) => <li key={t}><Link to={to}>{t}</Link><span className="muted">{what}</span></li>)}</ul>
      </section>

      <section className="doc-sec">
        <h2>After the match: every reviewed match</h2>
        <div className="tscroll">
          <table className="dtable">
            <thead><tr><th scope="col">Match</th><th scope="col">What it shows</th><th scope="col">Open</th></tr></thead>
            <tbody>{index.matches.map((m) => <MatchRow key={m.id} id={m.id} />)}</tbody>
          </table>
        </div>
      </section>

      <section className="doc-sec">
        <h2>Scouting report and print</h2>
        <ul className="recipes">
          {index.maps.filter((m) => (fo.gamesOnMap[m.id] ?? 0) > 0).map((m) => <li key={m.id}><Link to={`/report?opp=${fo.id}&map=${m.id}`}>{fo.name}, {m.name}</Link><span className="muted">One A4 page.</span></li>)}
          <li><Link to={`/report?opp=${other.id}&map=all`}>All maps for {other.name}</Link><span className="muted">One A4 page per map with games.</span></li>
          {thin && <li><Link to={`/report?opp=${thin.opp}&map=${thin.map}`}>Thin history</Link><span className="muted">Every spot “Too few rounds”.</span></li>}
        </ul>
      </section>

      <section className="doc-sec">
        <h2>Home, Method and Track record</h2>
        <ul className="recipes">
          <li><Link to="/">Home</Link><span className="muted">The last match's top finding on the map.</span></li>
          <li><Link to="/methodology">Method</Link><span className="muted">Steps, label rules, tested gains with interval bars, dropped ideas, limitations.</span></li>
          <li><Link to="/track-record">Track record</Link><span className="muted">Matches with expandable predictions, and the scatter.</span></li>
        </ul>
      </section>

      <section className="doc-sec">
        <h2>Loading, error and empty, for every page</h2>
        <div className="tscroll">
          <table className="dtable">
            <thead><tr><th scope="col">Page</th><th scope="col">Loading</th><th scope="col">Error</th><th scope="col">Empty</th></tr></thead>
            <tbody>
              {pages.map(([p, name]) => (
                <tr key={p}>
                  <th scope="row">{name}</th>
                  {['loading', 'error', 'empty'].map((s) => <td key={s}><Link to={`${p}?state=${s}`}>{s[0].toUpperCase() + s.slice(1)}</Link></td>)}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}

/** One match: its result and note, the whole match, each finding, and a round view. */
function MatchRow({ id }: { id: string }) {
  const index = useIndex();
  const m = index.matches.find((x) => x.id === id)!;
  const o = index.opponents.find((x) => x.id === m.opponentId);
  const data = useJson<MatchFile>(`matches/${id}.json`, false).data;
  const findings = data ? buildFindings(data) : [];
  return (
    <tr>
      <th scope="row">{m.scoreHome > m.scoreAway ? 'W' : 'L'} {m.scoreHome}–{m.scoreAway} vs {o?.name} · {index.maps.find((x) => x.id === m.mapId)?.name} · {fmtDate(m.date)}</th>
      <td>{m.note}</td>
      <td className="links">
        <Link to={`/after?match=${id}`}>Match</Link>
        {findings.map((_, k) => <Link key={k} to={`/after?match=${id}&finding=${k}`}>Finding {k + 1}</Link>)}
        <Link to={`/after?match=${id}&view=round&round=9`}>Round 9</Link>
        {m.scoreHome + m.scoreAway > 24 && <Link to={`/after?match=${id}&view=round&round=25`}>Overtime</Link>}
      </td>
    </tr>
  );
}
