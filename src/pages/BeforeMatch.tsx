import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import type { Category, ScoutingFile, Side, TimeBucket } from '../types';
import { CATEGORY_LABELS, TIME_BUCKETS } from '../types';
import { useForcedEmpty, useIndex, useJson } from '../lib/data';
import { DEFAULT_FILTERS, facetOptions, filterSpots, parseTimes, sortByImportance, timeProfile, type Filters } from '../lib/filters';
import { pct } from '../lib/format';
import { useParamSetter } from '../lib/params';
import { effectiveMap } from '../lib/maps';
import { GroupedBars } from '../components/Charts';
import { BeforeLegend, LegendPopover } from '../components/Legends';
import { DEFAULT_VIEW, MapView, type View } from '../components/MapView';
import { OperatorPanel } from '../components/OperatorPanel';
import { MapPicker, OpponentPicker } from '../components/Pickers';
import { SpotDetail } from '../components/SpotDetail';
import { SpotMarker } from '../components/SpotMarker';
import { TeamLogo } from '../components/TeamLogo';
import { Card, Empty, ErrorBox, InfoTip, LabelBadge, Loading, PageHeader, Segmented } from '../components/ui';

type ViewMode = 'both' | 'opp' | 'league';
const CATEGORIES = [...(Object.keys(CATEGORY_LABELS) as Category[]).map((c) => ({ id: c as Category | 'all', label: CATEGORY_LABELS[c] })), { id: 'all' as const, label: 'All utility' }];

export default function BeforeMatch() {
  const index = useIndex();
  const [params, set] = useParamSetter();
  const oppId = params.get('opp') ?? index.opponents[0].id;
  const oppForMap = index.opponents.find((o) => o.id === oppId) ?? index.opponents[0];
  const mapId = effectiveMap(index, oppForMap.id, params.get('map'));
  const side = (params.get('side') as Side) ?? 'defence';
  const mode = (params.get('view') as ViewMode) ?? 'both';
  const selectedId = params.get('spot');
  const filters: Filters = {
    category: (params.get('cat') as Category | 'all') ?? DEFAULT_FILTERS.category,
    time: parseTimes(params.get('time')),
    player: params.get('player') ?? 'all',
    agent: params.get('agent') ?? 'all',
    ability: params.get('ability') ?? 'all',
    use: (params.get('use') as Filters['use']) ?? 'all',
  };
  const map = index.maps.find((m) => m.id === mapId) ?? index.maps[0];
  const opp = index.opponents.find((o) => o.id === oppId) ?? index.opponents[0];

  const { data, error, loading, retry } = useJson<ScoutingFile>(`scouting/${opp.id}_${map.id}.json`);
  const forcedEmpty = useForcedEmpty();
  const [view, setView] = useState<View>(DEFAULT_VIEW);

  const roster = data?.roster ?? [];
  const key = params.toString();
  const filtered = useMemo(() => (data ? filterSpots(data.spots, side, filters, roster) : []), [data, side, key]); // eslint-disable-line react-hooks/exhaustive-deps
  const facets = useMemo(() => (data ? facetOptions(data.spots, side, filters) : null), [data, side, key]); // eslint-disable-line react-hooks/exhaustive-deps
  const selected = filtered.find((f) => f.spot.id === selectedId);
  const ranked = [...filtered].sort(sortByImportance);
  const total = data?.rounds[side] ?? 0;
  const profile = useMemo(() => timeProfile(filtered, total, filters, roster), [filtered, total, key]); // eslint-disable-line react-hooks/exhaustive-deps

  const setFilter = (patch: Record<string, string | undefined>) => set({ ...patch, spot: undefined });
  const filtersActive = filters.category !== 'sentinel' || filters.time.length > 0 || filters.player !== 'all' || filters.agent !== 'all' || filters.ability !== 'all';
  const toggleTime = (t: TimeBucket) => {
    const cur = new Set(filters.time);
    cur.has(t) ? cur.delete(t) : cur.add(t);
    setFilter({ time: [...cur].join(',') });
  };
  const counts = { habit: 0, standard: 0, too_few: 0 };
  for (const f of filtered) counts[f.spot.label]++;

  const heatOpp = filtered.map((f) => ({ x: f.spot.x, y: f.spot.y, v: f.share }));
  const heatLeague = filtered.map((f) => ({ x: f.spot.x, y: f.spot.y, v: f.leagueShare }));
  const top = ranked.slice(0, 8);

  return (
    <>
      <PageHeader
        title="Before match: scout the opponent"
        sub={
          <span className="inline-logo">
            <TeamLogo brand={opp} size={22} /> {opp.name} on {map.name}, {side}.{' '}
            {data && <>{data.gamesOnMap} earlier {data.gamesOnMap === 1 ? 'game' : 'games'} on this map · {data.rounds[side]} {side} rounds.</>}
          </span>
        }
        actions={
          <>
            <Link className="btn" to={`/report?opp=${opp.id}&map=${map.id}`}>Open printable brief</Link>
            <button className="btn" onClick={() => window.print()}>Print this view</button>
          </>
        }
      />

      <div className="controls no-print">
        <OpponentPicker opponents={index.opponents} value={opp.id} onChange={(id) => set({ opp: id, spot: undefined, player: undefined, agent: undefined, ability: undefined })} />
        <MapPicker maps={index.maps} games={opp.gamesOnMap} value={map.id} onChange={(id) => set({ map: id, spot: undefined })} />
        <div className="picker">
          <span className="lbl">Side</span>
          <Segmented<Side> value={side} onChange={(s) => set({ side: s, spot: undefined, player: undefined, agent: undefined, ability: undefined })} label="Side"
            options={[{ id: 'defence', label: 'Defence' }, { id: 'attack', label: 'Attack' }]} />
          <span className="lbl" style={{ marginTop: 12 }}>Map view</span>
          <Segmented<ViewMode> value={mode} onChange={(v) => set({ view: v })} label="Map view"
            options={[{ id: 'both', label: 'Side by side' }, { id: 'opp', label: 'Opponent' }, { id: 'league', label: 'League' }]} />
        </div>
      </div>

      <Card className="no-print filterbar">
        <div className="filters">
          <label>Utility
            <select aria-label="Utility" value={filters.category} onChange={(e) => setFilter({ cat: e.target.value, player: undefined, agent: undefined, ability: undefined })}>
              {CATEGORIES.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}
            </select>
          </label>
          <label>Player
            <select aria-label="Player" value={filters.player} onChange={(e) => setFilter({ player: e.target.value === 'all' ? undefined : e.target.value })}>
              <option value="all">All players</option>
              {facets?.players.map((p) => <option key={p.value} value={p.value}>{p.value} ({p.count})</option>)}
            </select>
          </label>
          <label>Agent
            <select aria-label="Agent" value={filters.agent} onChange={(e) => setFilter({ agent: e.target.value === 'all' ? undefined : e.target.value })}>
              <option value="all">All agents</option>
              {facets?.agents.map((p) => <option key={p.value} value={p.value}>{p.value} ({p.count})</option>)}
            </select>
          </label>
          <label>Ability
            <select aria-label="Ability" value={filters.ability} onChange={(e) => setFilter({ ability: e.target.value === 'all' ? undefined : e.target.value })}>
              <option value="all">All abilities</option>
              {facets?.abilities.map((p) => <option key={p.value} value={p.value}>{p.value} ({p.count})</option>)}
            </select>
          </label>
          <fieldset className="timefs">
            <legend>Time in round</legend>
            {TIME_BUCKETS.map((b) => {
              const n = facets?.times[b.id] ?? 0;
              const on = filters.time.includes(b.id);
              return (
                <label key={b.id} className="check">
                  <input type="checkbox" checked={on} disabled={!on && n === 0} onChange={() => toggleTime(b.id)} /> {b.label} <span className="muted small">({n})</span>
                </label>
              );
            })}
          </fieldset>
          <button className="btn" disabled={!filtersActive} onClick={() => setFilter({ cat: undefined, time: undefined, player: undefined, agent: undefined, ability: undefined })}>Reset filters</button>
        </div>
        <p className="muted small">Numbers in brackets are rounds that remain if you pick that option, so every option shows something. The league map follows the same filters (by agent and ability).</p>
      </Card>

      {loading && <Loading what="scouting data" />}
      {error && <ErrorBox message={error} onRetry={retry} />}
      {data && forcedEmpty && <Empty title="No scouting data for this selection" body="This is the empty state (?state=empty)." />}
      {data && !forcedEmpty && (
        <>
          <div className="split">
            <Card
              title={<>Utility map <InfoTip text="Heat shows the share of this team's rounds that used each spot. League heat uses the same scale. Marker shape shows the label." /></>}
              aside={<LegendPopover />}
            >
              <p className="summary-line">
                <strong>{filtered.length}</strong> spots shown ·{' '}
                <LabelBadge label="habit" showCount={false} /> {counts.habit} · <LabelBadge label="standard" showCount={false} /> {counts.standard} · <LabelBadge label="too_few" showCount={false} /> {counts.too_few}
              </p>
              {filtered.length === 0 && (
                <Empty title="No spots match these filters" body="Nothing in this team's rounds fits that combination. Reset the filters, or loosen the time or ability choice." />
              )}
              <div className={`maps maps-${mode}`}>
                {mode !== 'league' && (
                  <MapView map={map} heat={heatOpp} view={view} onView={setView} caption={opp.name}>
                    {(zoom) => filtered.map((f) => (
                      <SpotMarker key={f.spot.id} x={f.spot.x} y={f.spot.y} label={f.spot.label} name={f.spot.name} rounds={f.rounds} zoom={zoom}
                        selected={f.spot.id === selectedId} onSelect={() => set({ spot: f.spot.id })} />
                    ))}
                  </MapView>
                )}
                {mode !== 'opp' && (
                  <MapView map={map} heat={heatLeague} view={view} onView={setView} caption="League average">
                    {(zoom) => filtered.map((f) => (
                      <circle key={f.spot.id} cx={f.spot.x * 1000} cy={f.spot.y * 1000} r={6 / zoom} fill="#555" opacity={f.spot.id === selectedId ? 1 : 0.45} />
                    ))}
                  </MapView>
                )}
              </div>
              <BeforeLegend compact />
              <p className="muted small no-print">Scroll to zoom, drag to pan. Both maps move together.</p>
            </Card>
            <SpotDetail fs={selected} file={data} />
          </div>

          {filtered.length > 0 && (
            <Card title="Charts" aside={<span className="muted small">for the {filtered.length} filtered spots</span>}>
              <div className="charts2">
                <GroupedBars
                  title="Top spots by rounds: opponent vs league (share of rounds)"
                  rows={top.map((f) => ({ label: `${f.spot.name}`, values: [f.share, f.leagueShare] }))}
                  series={[{ name: opp.name, color: '#0f6b66' }, { name: 'League', color: '#98a4ae' }]}
                />
                <GroupedBars
                  title="When in the round (casts per round)"
                  orientation="vertical"
                  rows={profile.map((p) => ({ label: p.bucket.label, values: [p.opp, p.league] }))}
                  series={[{ name: opp.name, color: '#0f6b66' }, { name: 'League', color: '#98a4ae' }]}
                  format={(v) => v.toFixed(2)}
                />
              </div>
            </Card>
          )}

          <Card title="Findings" aside={<span className="muted small">{ranked.length} spots · sorted by label, then rounds</span>}>
            <table className="table">
              <thead><tr><th>Spot</th><th>Utility</th><th>Label</th><th className="num">Opponent</th><th className="num">League</th><th className="num">Rounds</th></tr></thead>
              <tbody>
                {ranked.map((f) => (
                  <tr key={f.spot.id} className={f.spot.id === selectedId ? 'row-sel' : ''}>
                    <td><button className="linkbtn" onClick={() => set({ spot: f.spot.id })}>{f.spot.name}</button></td>
                    <td>{f.spot.category}</td>
                    <td><LabelBadge label={f.spot.label} showCount={false} /></td>
                    <td className="num">{pct(f.share)}</td>
                    <td className="num">{pct(f.leagueShare)}</td>
                    <td className="num">{f.rounds}</td>
                  </tr>
                ))}
                {ranked.length === 0 && <tr><td colSpan={6} className="muted">No spots for this filter combination.</td></tr>}
              </tbody>
            </table>
          </Card>

          <Card title="Games behind this brief" aside={<span className="muted small">{data.games.length} earlier {data.games.length === 1 ? 'game' : 'games'} on {map.name}</span>}>
            <table className="table compact">
              <thead><tr><th>Game</th><th>Date</th><th>Against</th><th>Result</th></tr></thead>
              <tbody>
                {data.games.map((g) => <tr key={g.g}><td>G{g.g}</td><td>{g.date}</td><td>{g.vs}</td><td>{g.result} {g.score}</td></tr>)}
              </tbody>
            </table>
          </Card>

          <div className="split even">
            <OperatorPanel operator={data.operator} map={map} maps={index.maps} />
            <Card title="What's standard">
              <p className="muted small">Where not to spend prep time: they play it like the league does.</p>
              {data.standard.length === 0 ? <p className="muted">Nothing marked standard with enough rounds.</p> : (
                <ul className="plain">{data.standard.map((s) => <li key={s}>{s}</li>)}</ul>
              )}
            </Card>
          </div>
        </>
      )}
    </>
  );
}
