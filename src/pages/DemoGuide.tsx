import { Link } from 'react-router-dom';
import { CATEGORY_LABELS, type Category } from '../types';
import { useIndex, useJson } from '../lib/data';
import type { ScoutingFile } from '../types';
import { fmtDate } from '../lib/format';
import { TeamLogo } from '../components/TeamLogo';
import { Card, PageHeader } from '../components/ui';

interface Sample { opp: string; oppName: string; map: string; mapName: string; player: string; agent: string; ability: string; spot: string; other: string; thin: { opp: string; map: string } | null }

function recipes(x: Sample): { title: string; what: string; to: string }[] {
  const b = `/before?opp=${x.opp}&map=${x.map}`;
  return [
    { title: 'Default view', what: 'Defence sentinel utility, all players: habits, standard spots, heat vs league.', to: `${b}&side=defence` },
    { title: 'Attack smokes, 20–40 s', what: 'Category + time filter; both maps narrow together.', to: `${b}&side=attack&cat=smoke&time=t20_40` },
    { title: 'One player', what: 'Player filter: league map follows that player\u2019s agent.', to: `${b}&side=defence&cat=sentinel&player=${encodeURIComponent(x.player)}` },
    { title: 'One ability', what: `Agent + ability filter (${x.agent} ${x.ability}).`, to: `${b}&side=defence&cat=all&agent=${encodeURIComponent(x.agent)}&ability=${encodeURIComponent(x.ability)}` },
    { title: 'Several time buckets', what: 'Buy phase and 0–20 s together.', to: `/before?opp=${x.other}&map=${x.map}&side=defence&cat=recon&time=buy,t0_20` },
    { title: 'All utility at once', what: 'Every category on one map.', to: `${b}&side=attack&cat=all` },
    { title: 'Selected spot with evidence', what: 'Spot detail, why-this-label and the rounds-behind-it modal.', to: `${b}&side=defence&cat=all&spot=${x.spot}` },
    ...(x.thin ? [{ title: 'Thin history', what: 'An opponent with few earlier games on this map: every spot reads “Too few rounds”.', to: `/before?opp=${x.thin.opp}&map=${x.thin.map}&side=defence&cat=all` }] : []),
  ];
}

export default function DemoGuide() {
  const index = useIndex();
  const pages = ['/before', '/after', '/report', '/methodology', '/track-record'];
  // featured sample: the opponent + map with the most earlier games, so every recipe has data behind it
  let fo = index.opponents[0]!, fm = index.maps[0]!, best = -1;
  for (const o of index.opponents) for (const m of index.maps) if ((o.gamesOnMap[m.id] ?? 0) > best) { best = o.gamesOnMap[m.id] ?? 0; fo = o; fm = m; }
  const other = index.opponents.find((o) => o.id !== fo.id && (o.gamesOnMap[fm.id] ?? 0) > 0) ?? fo;
  let thin: Sample['thin'] = null;
  for (const o of index.opponents) for (const m of index.maps) if (!thin && (o.gamesOnMap[m.id] ?? 0) > 0 && (o.gamesOnMap[m.id] ?? 0) < 3) thin = { opp: o.id, map: m.id };
  const sf = useJson<ScoutingFile>(`scouting/${fo.id}_${fm.id}.json`, false).data;
  const sp = sf?.spots.find((q) => q.side === 'defence') ?? sf?.spots[0];
  const sample: Sample = {
    opp: fo.id, oppName: fo.name, map: fm.id, mapName: fm.name, other: other.id, thin,
    player: sf?.roster[0]?.name ?? 'Nova', agent: sp?.casts[0]?.agent ?? sf?.roster[0]?.agent ?? 'Killjoy', ability: sp?.casts[0]?.ability ?? 'Turret', spot: sp?.id ?? 'd1',
  };
  const RECIPES = recipes(sample);
  return (
    <>
      <PageHeader title={index.demo ? 'Demo guide' : 'Use cases'} sub={`Every use case in the prototype, one click away. ${index.demo ? 'All data is fabricated.' : 'Built from the local GRID data.'}`} />

      <Card title="1. Before match: every opponent, map and side">
        <p className="muted small">Games on the map decide how strong the labels can be: 5+ games give full labels, 3–4 allow them with more rounds, under 3 are always “Too few rounds”.</p>
        <table className="table compact">
          <thead><tr><th>Opponent</th>{index.maps.map((m) => <th key={m.id}>{m.name} (games)</th>)}</tr></thead>
          <tbody>
            {index.opponents.map((o) => (
              <tr key={o.id}>
                <td><span className="inline-logo"><TeamLogo brand={o} size={22} /> {o.name}</span></td>
                {index.maps.map((m) => (
                  <td key={m.id}>
                    {o.gamesOnMap[m.id] ? <>{o.gamesOnMap[m.id]} · <Link to={`/before?opp=${o.id}&map=${m.id}&side=defence`}>Defence</Link> · <Link to={`/before?opp=${o.id}&map=${m.id}&side=attack`}>Attack</Link></> : <span className="muted">–</span>}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </Card>

      <Card title={`2. Before match: every side × utility combination (${fo.name}, ${fm.name})`}>
        <table className="table compact">
          <thead><tr><th>Utility</th><th>Defence</th><th>Attack</th></tr></thead>
          <tbody>
            {(Object.keys(CATEGORY_LABELS) as Category[]).map((c) => (
              <tr key={c}>
                <td>{CATEGORY_LABELS[c]}</td>
                <td><Link to={`/before?opp=${fo.id}&map=${fm.id}&side=defence&cat=${c}`}>Open</Link></td>
                <td><Link to={`/before?opp=${fo.id}&map=${fm.id}&side=attack&cat=${c}`}>Open</Link></td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>

      <Card title="3. Before match: filter recipes">
        <ul className="plain">{RECIPES.map((r) => <li key={r.title}><Link to={r.to}>{r.title}</Link>: <span className="muted">{r.what}</span></li>)}</ul>
      </Card>

      <Card title="4. After match: every reviewed match">
        <table className="table compact">
          <thead><tr><th>Match</th><th>What it shows</th><th>Views</th></tr></thead>
          <tbody>
            {index.matches.map((m) => {
              const o = index.opponents.find((x) => x.id === m.opponentId);
              return (
                <tr key={m.id}>
                  <td>{m.scoreHome > m.scoreAway ? 'W' : 'L'} {m.scoreHome}–{m.scoreAway} vs {o?.name} · {index.maps.find((x) => x.id === m.mapId)?.name} · {fmtDate(m.date)}</td>
                  <td>{m.note}</td>
                  <td>
                    <Link to={`/after?match=${m.id}`}>All</Link> · <Link to={`/after?match=${m.id}&half=1`}>1st half</Link> · <Link to={`/after?match=${m.id}&half=2`}>2nd half</Link>
                    {m.scoreHome + m.scoreAway > 24 && <> · <Link to={`/after?match=${m.id}&half=3`}>Overtime</Link></>} · <Link to={`/after?match=${m.id}&cost=1`}>with cost column</Link>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </Card>

      <Card title="5. Scouting report and print">
        <ul className="plain">
          {index.maps.filter((m) => (fo.gamesOnMap[m.id] ?? 0) > 0).map((m) => <li key={m.id}><Link to={`/report?opp=${fo.id}&map=${m.id}`}>{fo.name}, {m.name}</Link></li>)}
          <li><Link to={`/report?opp=${other.id}&map=all`}>All maps for {other.name} (one A4 page each)</Link></li>
          {thin && <li><Link to={`/report?opp=${thin.opp}&map=${thin.map}`}>Thin-data page (all “Too few rounds”)</Link></li>}
        </ul>
      </Card>

      <Card title="6. Methodology and track record">
        <ul className="plain">
          <li><Link to="/methodology">Methodology</Link>: findings, forest chart, dropped ideas, label rules, data facts, limitations</li>
          <li><Link to="/track-record">Track record</Link>: hits and misses, scatter chart, hit rate by label</li>
        </ul>
      </Card>

      <Card title="7. Loading, error and empty states for every page">
        <table className="table compact">
          <thead><tr><th>Page</th><th>Loading</th><th>Error</th><th>Empty</th></tr></thead>
          <tbody>
            {pages.map((p) => (
              <tr key={p}>
                <td>{p}</td>
                {['loading', 'error', 'empty'].map((s) => <td key={s}><Link to={`${p}?state=${s}`}>{s}</Link></td>)}
              </tr>
            ))}
          </tbody>
        </table>
      </Card>
    </>
  );
}
