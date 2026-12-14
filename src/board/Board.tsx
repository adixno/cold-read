import './board.css';
import type { ReactNode } from 'react';

/**
 * The After and Before layout (design doc §7, §9): map · 176 px column · 420 px side panel at 1200 px and wider;
 * side panel on top below that; one column under 700 px. `below` holds the selected round (After) or lists (Before).
 */
export function Board({ map, column, side, below }: { map: ReactNode; column: ReactNode; side: ReactNode; below?: ReactNode }) {
  return (
    <main id="main" className="board">
      <section className="board-map">{map}</section>
      <section className="board-col">{column}</section>
      <section className="board-side">{side}</section>
      {below && <section className="board-below">{below}</section>}
    </main>
  );
}
