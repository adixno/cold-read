import './board.css';
import { createContext, useContext, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { getMapData, mapImageUrl, type Callout } from '../lib/maps-data';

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

/**
 * The square minimap with tape labels. Children are positioned in the map's 0..1 frame by the caller
 * (`left: x*100%`, `top: y*100%`). Height is capped by the small viewport height so mobile bars never cut it.
 */
/** `hideCallout`: a tape the view names elsewhere and would only collide with (the finding's spot under its dots). */
export function MapCanvas({ mapId, hotCallout = null, hideCallout = null, showAllCallouts = false, children }: { mapId: string; hotCallout?: string | null; hideCallout?: string | null; showAllCallouts?: boolean; children?: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState(0);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setSize(Math.round(e.contentRect.width)));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const md = getMapData(mapId);
  if (!md) return <div className="mapcanvas missing" role="img" aria-label={`No map data for ${mapId}`} />;
  const tapes = visibleTapes(md.callouts, { narrow: size > 0 && size < 520, hot: hotCallout, showAll: showAllCallouts }).filter((t) => showAllCallouts || t.name !== hideCallout);
  return (
    <div className="mapcanvas" ref={ref} role="img" aria-label={`${md.name} minimap`}>
      <img src={mapImageUrl(md)} alt="" draggable={false} />
      {tapes.map((t) => (
        <span key={t.name} className={`tape${t.site ? ' site' : ''}${t.name === hotCallout ? ' hot' : ''}`} style={{ left: `${t.x * 100}%`, top: `${t.y * 100}%` }}>{t.label}</span>
      ))}
      <SizeCtx.Provider value={size}>{children}</SizeCtx.Provider>
    </div>
  );
}
