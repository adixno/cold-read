import './board.css';
import type { ReactNode } from 'react';

/**
 * The After and Before layout (design doc §7, §9): map · 176 px column · 420 px side panel at 1200 px and wider;
 * side panel on top below that; one column under 700 px. `below` holds the selected round (After) or lists (Before);
 * `belowWide` puts it under the whole board on wide screens instead of under the side panel.
 */
export function Board({ map, column, side, below, belowWide = false }: { map: ReactNode; column: ReactNode; side: ReactNode; below?: ReactNode; belowWide?: boolean }) {
  return (
    <div className={`board${belowWide ? ' below-wide' : ''}`}>
      <section className="board-map">{map}</section>
      <section className="board-col">{column}</section>
      <section className="board-side">{side}</section>
      {below && <section className="board-below">{below}</section>}
    </div>
  );
}
