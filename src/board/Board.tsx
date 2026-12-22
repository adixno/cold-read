import './board.css';
import type { ReactNode } from 'react';

/**
 * The After and Before layout (design doc §7, §9): title row on top, then map · 176 px column · 420 px side panel at 1200 px and wider;
 * side panel on top below that; one column under 700 px. `below` holds the selected round (After) or lists (Before);
 * `belowWide` puts it under the whole board on wide screens instead of under the side panel.
 */
export function Board({ head, map, column, side, below, belowWide = false }: { head: ReactNode; map: ReactNode; column: ReactNode; side: ReactNode; below?: ReactNode; belowWide?: boolean }) {
  return (
    <div className={`board${belowWide ? ' below-wide' : ''}`}>
      <header className="board-head">{head}</header>
      <section className="board-side">{side}</section>{/* first after the title in the DOM: keyboard and screen readers reach the findings before 24 rungs; the grid places it */}
      <section className="board-map">{map}</section>
      <section className="board-col">{column}</section>
      {below && <section className="board-below">{below}</section>}
    </div>
  );
}
