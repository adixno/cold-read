import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { CATEGORY_LABELS, type ScoutingFile, type Side } from '../types';
import { useForcedEmpty, useIndex, useJson } from '../lib/data';
import { defaultCategory, facetOptions, filterSpots, parseTimes, sortByImportance, type Filters } from '../lib/filters';
import { LABELS, fmtDate, plural } from '../lib/format';
import { useParamSetter } from '../lib/params';
import { effectiveMap } from '../lib/maps';
import { Board } from '../board/Board';
import { MapCanvas } from '../board/MapCanvas';
import { ErrorBox, Segmented } from '../components/ui';
import { OperatorPanel } from '../components/OperatorPanel';
import { SpotDetail } from '../components/SpotDetail';
import { FiltersColumn } from '../before/FiltersColumn';
import { SpotList } from '../before/SpotList';
import { SpotMarks, type Layer } from '../before/SpotMarks';
import { SpotRounds } from '../before/SpotRounds';

const reducedMotion = () => typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
const LAYERS: { id: Layer; label: string }[] = [{ id: 'them', label: 'Them' }, { id: 'league', label: 'League' }, { id: 'both', label: 'Both' }];

/** Before the match (design doc §7.2): what will this opponent do on this map, and how sure are we? */
export default function BeforeMatch() {
  const index = useIndex();
  const [params, set] = useParamSetter();
  const opp = index.opponents.find((o) => o.id === params.get('opp')) ?? index.opponents[0];
  const requested = params.get('map');
  const mapId = effectiveMap(index, opp.id, requested === 'all' ? null : requested); // 'all' (from the printable brief) means no map chosen
  const map = index.maps.find((m) => m.id === mapId) ?? index.maps[0];
  const requestedMap = requested && requested !== 'all' && requested !== mapId ? index.maps.find((m) => m.id === requested) : undefined;
  const layer = (LAYERS.some((l) => l.id === params.get('view')) ? params.get('view') : 'them') as Layer;
  const selectedId = params.get('spot');
  const { data, error, loading, retry } = useJson<ScoutingFile>(`scouting/${opp.id}_${map.id}.json`);
  // URL values are checked, so a mistyped link falls back to the default instead of drawing an empty board
  const sideParam = params.get('side');
  const hasSide = (s: Side) => !!data?.spots.some((x) => x.side === s);
  const side: Side = sideParam === 'attack' || sideParam === 'defence' ? sideParam
    : data && !hasSide('defence') && hasSide('attack') ? 'attack' : 'defence'; // a thin team may have spots on one side only
  const defaultCat = data ? defaultCategory(data.spots, side) : 'sentinel';
  const catParam = params.get('cat');
  const useParam = params.get('use');
  const filters: Filters = {
    category: catParam === 'all' || (catParam && catParam in CATEGORY_LABELS) ? (catParam as Filters['category']) : defaultCat,
    time: parseTimes(params.get('time')),
    player: params.get('player') ?? 'all',
    agent: params.get('agent') ?? 'all',
    ability: params.get('ability') ?? 'all',
    use: useParam === 'setup' || useParam === 'used' ? useParam : 'all',
  };
  const forcedEmpty = useForcedEmpty();
  const key = params.toString();
  const roster = data?.roster ?? [];
  const filtered = useMemo(() => (data && !forcedEmpty ? filterSpots(data.spots, side, filters, roster).sort(sortByImportance) : []), [data, forcedEmpty, side, key]); // eslint-disable-line react-hooks/exhaustive-deps
  const facets = useMemo(() => (data ? facetOptions(data.spots, side, filters) : null), [data, side, key]); // eslint-disable-line react-hooks/exhaustive-deps
  const selected = filtered.find((f) => f.spot.id === selectedId);

  const title = `How ${opp.name} plays ${map.name}`;
  const active = filters.category !== defaultCat || filters.use !== 'all' || filters.time.length > 0 || filters.player !== 'all' || filters.agent !== 'all' || filters.ability !== 'all';
  const reset = () => set({ cat: undefined, use: undefined, time: undefined, player: undefined, agent: undefined, ability: undefined, spot: undefined });

  if (error) return <div className="board-msg"><h1 className="cond board-title">{title}</h1><ErrorBox message={error} onRetry={retry} /></div>;
  if (loading || !data) return <BeforeSkeleton title={title} />;

  const dates = data.games.map((g) => g.date).sort();
  const note = requestedMap ? <p className="note">No earlier games for {opp.name} on {requestedMap.name}, so this shows {map.name}.</p> : null;

  return (
    <Board
      belowWide
      map={
        <>
          <div className="maphead">
            <b>{side === 'defence' ? 'Defence' : 'Attack'}: where they set up and stood</b>
            <span>{plural(filtered.length, 'spot')} · Yellow diamond: their habit · Hollow: standard · Dashed: too few rounds</span>
          </div>
          <MapCanvas mapId={map.id} hotCallout={selected?.spot.name ?? null}>
            <SpotMarks spots={filtered} selectedId={selectedId} onSelect={(id) => set({ spot: id })} layer={layer} />
            {selected && <SpotRounds key={selected.spot.id} casts={selected.casts} animate={!reducedMotion()} />}
          </MapCanvas>
          <p className="cap">Spots are where the player stood when they used the ability.</p>
        </>
      }
      column={
        <FiltersColumn facets={facets} filters={filters} side={side} defaultCat={defaultCat} active={active} onReset={reset}
          onSide={(s) => set({ side: s, spot: undefined, player: undefined, agent: undefined, ability: undefined })}
          onChange={(patch) => set({ ...patch, spot: undefined })} />
      }
      head={
        <>
          <h1 className="cond board-title">{title}</h1>
          <p className="meta">{data.gamesOnMap} {data.gamesOnMap === 1 ? 'game' : 'games'} · {plural(data.rounds[side], `${side} round`)}{dates.length > 0 && <> · {dates[0] === dates[dates.length - 1] ? fmtDate(dates[0]) : <>{fmtDate(dates[0])} to {fmtDate(dates[dates.length - 1])}</>}</>}</p>
        </>
      }
      side={
        <>
          {note}
          <div className="layer"><Segmented<Layer> value={layer} onChange={(v) => set({ view: v === 'them' ? undefined : v })} options={LAYERS} label="Map layer" /></div>
          {filtered.length === 0
            ? <div className="empty-spots"><p>{forcedEmpty ? 'No scouting data for this selection.' : 'No spots match these filters.'}</p>{active && <button type="button" className="btn" onClick={reset}>Reset filters</button>}</div>
            : <SpotList spots={filtered} selectedId={selectedId} onSelect={(id) => set({ spot: id })} />}
          {selected && <a className="to-detail" href="#spot-detail">Why “{LABELS[selected.spot.label].text}” for {selected.spot.name}: details below the board</a>}
          <p className="sr-only" role="status">{selected ? `${selected.spot.name}: ${LABELS[selected.spot.label].text}, ${plural(selected.rounds, 'round')}. Details below the board.` : ''}</p>
          <Link className="brief" to={`/report?opp=${opp.id}&map=${map.id}`}>Open printable brief</Link>
        </>
      }
      below={
        <div className="before-below">
          {selected && <div id="spot-detail"><SpotDetail fs={selected} file={data} /></div>}
          <OperatorPanel operator={data.operator} map={map} maps={index.maps.filter((m) => (opp.gamesOnMap[m.id] ?? 0) > 0)} />
          <section className="standard">
            <h2>What's standard</h2>
            <p className="muted">Where not to spend prep time: they play it like the league does.</p>
            {data.standard.length === 0 ? <p className="muted">Nothing marked standard with enough rounds.</p> : <ul className="plain">{data.standard.map((s) => <li key={s}>{s}</li>)}</ul>}
          </section>
        </div>
      }
    />
  );
}

/** Still shapes of the board while the scouting file loads (no shimmer). */
function BeforeSkeleton({ title }: { title: string }) {
  return (
    <div className="board skeleton" role="status" aria-label="Loading the scouting data">
      <section className="board-map"><div className="mapcanvas" /></section>
      <section className="board-col">{Array.from({ length: 8 }, (_, i) => <div key={i} className="sk-row" />)}</section>
      <header className="board-head"><h1 className="cond board-title">{title}</h1></header>
      <section className="board-side">{Array.from({ length: 4 }, (_, i) => <div key={i} className="sk-finding" />)}</section>
    </div>
  );
}
