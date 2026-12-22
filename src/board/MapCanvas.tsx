import './board.css';
import { createContext, useCallback, useContext, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { getMapData, mapImageUrl, type Callout } from '../lib/maps-data';
import { dodgeTapes } from './relax';

/** Which callouts get a tape label (design doc §6 Map labels, §7). */
export function visibleTapes(callouts: Callout[], o: { narrow: boolean; hot: string | null; showAll: boolean }) {
  return callouts
    .filter((c) => {
      if (o.showAll || c.name === o.hot) return true;
      if (/ Site$/.test(c.name)) return true;
      if (c.name.endsWith('Spawn')) return false;
      return !o.narrow;
    })
    .map((c) => ({ ...c, label: / Site$/.test(c.name) ? c.name.replace(/ Site$/, '') : c.name, site: / Site$/.test(c.name) }));
}

export const SizeCtx = createContext(0); // exported so tests can give children a map width
/** Rendered map width in px, for children that place things in pixels (ring, label spacing). */
export const useMapSize = () => useContext(SizeCtx);
const CoverCtx = createContext<(names: string[]) => void>(() => {});
/** For a child that draws over the map: names the tapes it covers, which are then hidden (they would only peek out). */
export const useCoverTapes = () => useContext(CoverCtx);

/**
 * The square minimap with tape labels. Children are positioned in the map's 0..1 frame by the caller
 * (`left: x*100%`, `top: y*100%`). Height is capped by the small viewport height so mobile bars never cut it.
 */
/** `hideCallout`: a tape the view names elsewhere and would only collide with (the finding's spot under its dots). */
export function MapCanvas({ mapId, hotCallout = null, hideCallout = null, showAllCallouts = false, children }: { mapId: string; hotCallout?: string | null; hideCallout?: string | null; showAllCallouts?: boolean; children?: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState(0);
  const [dodge, setDodge] = useState<Record<string, 'below' | 'off'>>({});
  const [covered, setCovered] = useState<string[]>([]);
  const cover = useCallback((names: string[]) => setCovered((cur) => (cur.join('|') === names.join('|') ? cur : names)), []);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setSize(Math.round(e.contentRect.width)));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const md = getMapData(mapId);
  const tapes = md ? visibleTapes(md.callouts, { narrow: size > 0 && size < 520, hot: hotCallout, showAll: showAllCallouts }).filter((t) => showAllCallouts || t.name !== hideCallout) : [];
  const tapeKey = tapes.map((t) => t.name).join('|');
  // Measure the tapes (their width depends on the font) and flip or hide any that would overlap another.
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el || !size) return;
    let live = true;
    const run = () => {
      if (!live) return;
      const items = [...el.querySelectorAll<HTMLElement>(':scope > .tape')].map((t) => {
        const site = t.classList.contains('site'), w = t.offsetWidth, h = t.offsetHeight, x = t.offsetLeft, y = t.offsetTop;
        return { id: t.dataset.name!, r: { x: x - w / 2, y: site ? y - h / 2 : y - 12 - h, w, h }, fixed: site, hot: t.classList.contains('hot') };
      }).sort((p, q) => Number(q.fixed) - Number(p.fixed) || Number(q.hot) - Number(p.hot));
      const next = dodgeTapes(items, (r) => r.h + 24);
      setDodge((cur) => (JSON.stringify(cur) === JSON.stringify(next) ? cur : next));
    };
    run();
    document.fonts?.ready.then(run);
    return () => { live = false; };
  }, [size, tapeKey, hotCallout]);
  if (!md) return <div className="mapcanvas missing" role="img" aria-label={`No map data for ${mapId}`} />;
  return (
    <div className="mapcanvas" ref={ref} role="group" aria-label={`${md.name} minimap`}>{/* group, not img: it holds spot buttons and labelled dots */}
      <img src={mapImageUrl(md)} alt="" draggable={false} />
      {tapes.map((t) => (
        <span key={t.name} data-name={t.name} className={`tape${t.site ? ' site' : ''}${t.name === hotCallout ? ' hot' : ''}${dodge[t.name] ? ` ${dodge[t.name]}` : ''}${covered.includes(t.name) ? ' covered' : ''}`} style={{ left: `${t.x * 100}%`, top: `${t.y * 100}%` }}>{t.label}</span>
      ))}
      <SizeCtx.Provider value={size}><CoverCtx.Provider value={cover}>{children}</CoverCtx.Provider></SizeCtx.Provider>
    </div>
  );
}
