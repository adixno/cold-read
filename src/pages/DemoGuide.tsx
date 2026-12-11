import { Link } from 'react-router-dom';
import { CATEGORY_LABELS, type Category } from '../types';
import { useIndex } from '../lib/data';
import { fmtDate } from '../lib/format';
import { TeamLogo } from '../components/TeamLogo';
import { Card, PageHeader } from '../components/ui';

const RECIPES: { title: string; what: string; to: string }[] = [
  { title: 'Default view', what: 'Defence sentinel utility, all players: habits, standard spots, heat vs league.', to: '/before?opp=alpha&map=haven&side=defence' },
  { title: 'Attack smokes, 20–40 s', what: 'Category + time filter; both maps narrow together.', to: '/before?opp=alpha&map=haven&side=attack&cat=smoke&time=t20_40' },
  { title: 'One player', what: 'Player filter: league map follows that player\u2019s agent.', to: '/before?opp=alpha&map=haven&side=defence&cat=sentinel&player=Nova' },
  { title: 'One ability', what: 'Agent + ability filter (Killjoy Turret).', to: '/before?opp=alpha&map=haven&side=defence&cat=sentinel&agent=Killjoy&ability=Turret' },
  { title: 'Several time buckets', what: 'Buy phase and 0–20 s together.', to: '/before?opp=bravo&map=haven&side=defence&cat=recon&time=buy,t0_20' },
  { title: 'All utility at once', what: 'Every category on one map.', to: '/before?opp=charlie&map=haven&side=attack&cat=all' },
  { title: 'Empty filter combination', what: 'Player with no casts in this category: the empty state with guidance.', to: '/before?opp=alpha&map=haven&side=defence&cat=sentinel&player=Tarn' },
  { title: 'Selected spot with evidence', what: 'Spot detail, why-this-label and the rounds-behind-it modal.', to: '/before?opp=alpha&map=haven&side=defence&cat=sentinel&spot=d-C-lane' },
];

export default function DemoGuide() {
  const index = useIndex();
  const pages = ['/before', '/after', '/report', '/methodology', '/track-record'];
  return (
    <>
      <PageHeader title="Demo guide" sub="Every use case in the prototype, one click away. All data is fabricated." />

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
                    {o.gamesOnMap[m.id]} · <Link to={`/before?opp=${o.id}&map=${m.id}&side=defence`}>Defence</Link> · <Link to={`/before?opp=${o.id}&map=${m.id}&side=attack`}>Attack</Link>
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </Card>

      <Card title="2. Before match: every side × utility combination (Demo Team Alpha, Haven)">
        <table className="table compact">
          <thead><tr><th>Utility</th><th>Defence</th><th>Attack</th></tr></thead>
          <tbody>
            {(Object.keys(CATEGORY_LABELS) as Category[]).map((c) => (
              <tr key={c}>
                <td>{CATEGORY_LABELS[c]}</td>
                <td><Link to={`/before?opp=alpha&map=haven&side=defence&cat=${c}`}>Open</Link></td>
                <td><Link to={`/before?opp=alpha&map=haven&side=attack&cat=${c}`}>Open</Link></td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>

      <Card title="3. Before match: filter recipes">
        <ul className="plain">{RECIPES.map((r) => <li key={r.title}><Link to={r.to}>{r.title}</Link>: <span className="muted">{r.what}</span></li>)}</ul>
      </Card>

      <Card title="4. After match: every demo match">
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
          {index.maps.map((m) => <li key={m.id}><Link to={`/report?opp=alpha&map=${m.id}`}>Alpha, {m.name}</Link></li>)}
          <li><Link to="/report?opp=bravo&map=all">All maps for Bravo (one A4 page each)</Link></li>
          <li><Link to="/report?opp=charlie&map=ascent">Thin-data page: Charlie on Ascent (all “Too few rounds”)</Link></li>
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
