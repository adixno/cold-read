import './board.css';
import { useSyncExternalStore, type ReactNode } from 'react';

const PHONE = '(max-width: 699px)'; // the one-column breakpoint in board.css
const onPhone = (cb: () => void) => { const m = matchMedia(PHONE); m.addEventListener('change', cb); return () => m.removeEventListener('change', cb); };

/**
 * The After and Before layout (design doc §7, §9): title row on top, then map · 176 px column · 420 px side panel at 1200 px and wider;
 * side panel on top below that; one column under 700 px. `below` holds the selected round (After) or lists (Before);
 * `belowWide` puts it under the whole board on wide screens instead of under the side panel. `columnFirst` puts the column
 * (Before's filters) and then the map above the side panel on phones, in the DOM too, so tab order follows the screen.
 */
export function Board({ head, map, column, side, below, belowWide = false, columnFirst = false }: { head: ReactNode; map: ReactNode; column: ReactNode; side: ReactNode; below?: ReactNode; belowWide?: boolean; columnFirst?: boolean }) {
  const phone = useSyncExternalStore(onPhone, () => matchMedia(PHONE).matches, () => false);
  const parts = [
    <section key="side" className="board-side">{side}</section>, // first after the title in the DOM: keyboard and screen readers reach the findings before 24 rungs; the grid places it
    <section key="map" className="board-map">{map}</section>,
    <section key="col" className="board-col">{column}</section>,
  ];
  return (
    <div className={`board${belowWide ? ' below-wide' : ''}${columnFirst ? ' col-first' : ''}`}>
      <header className="board-head">{head}</header>
      {columnFirst && phone ? parts.reverse() : parts}
      {below && <section className="board-below">{below}</section>}
    </div>
  );
}
