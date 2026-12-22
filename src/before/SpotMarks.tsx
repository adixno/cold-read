import './before.css';
import { useEffect, useLayoutEffect, useRef } from 'react';
import { useCoverTapes, useMapSize } from '../board/MapCanvas';
import type { FilteredSpot } from '../lib/filters';
import { LABELS, plural } from '../lib/format';

export type Layer = 'them' | 'league' | 'both';

/**
 * The opponent's spots on the map (design doc §7.2): a diamond per spot, filled yellow with its round count for
 * Their habit, hollow for Standard, dashed for Too few rounds. The league layer draws its share at each spot as a faint disc.
 */
export function SpotMarks({ spots, selectedId, onSelect, layer }: { spots: FilteredSpot[]; selectedId: string | null; onSelect(id: string): void; layer: Layer }) {
  const size = useMapSize();
  const cover = useCoverTapes();
  const anchor = useRef<HTMLSpanElement>(null);
  // callout tapes that a diamond, a round dot or a round tag hides by a fifth or more are hidden, as on After
  useLayoutEffect(() => {
    const canvas = anchor.current?.closest('.mapcanvas');
    if (!canvas || !size) return;
    const box = (e: Element) => e.getBoundingClientRect();
    const ov = (a: DOMRect, b: DOMRect) => Math.max(0, Math.min(a.right, b.right) - Math.max(a.left, b.left)) * Math.max(0, Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top));
    const marks = [...canvas.querySelectorAll('.sm, .spotrounds .sd, .spotrounds .sd-tag')].map(box);
    cover([...canvas.querySelectorAll<HTMLElement>('.tape:not(.site)')].filter((t) => {
      const r = box(t);
      return marks.some((m) => ov(r, m) >= 0.2 * r.width * r.height);
    }).map((t) => t.dataset.name!));
  }, [size, spots, selectedId, layer, cover]); // re-measured when the marks or the selected spot's rounds change, not on every render
  useEffect(() => () => cover([]), [cover]);
  return (
    <>
      <span ref={anchor} hidden />
      {layer !== 'them' && spots.map(({ spot, leagueShare }) => {
        const d = Math.max(8, 64 * Math.sqrt(leagueShare));
        return <span key={`l-${spot.id}`} className="disc" aria-hidden="true" style={{ left: `${spot.x * 100}%`, top: `${spot.y * 100}%`, width: d, height: d }} />;
      })}
      {layer !== 'league' && spots.map(({ spot, rounds }) => (
        <button key={spot.id} type="button" data-spot={spot.id} className={`sm ${spot.label}${spot.id === selectedId ? ' sel' : ''}`} style={{ left: `${spot.x * 100}%`, top: `${spot.y * 100}%` }}
          aria-pressed={spot.id === selectedId} aria-label={`${spot.name}, ${LABELS[spot.label].text}, ${plural(rounds, 'round')}`} onClick={() => onSelect(spot.id)}>
          <span>{spot.label === 'habit' ? rounds : ''}</span>
        </button>
      ))}
    </>
  );
}
