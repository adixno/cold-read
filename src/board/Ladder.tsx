import './board.css';
import { Fragment, useRef, type KeyboardEvent } from 'react';
import type { Side } from '../types';

export interface LadderRound { n: number; won: boolean; side: Side; half: 1 | 2 | 3 }

/** Round after a key press on the ladder, or null if the key does not move it. */
export function nextRound(ns: number[], current: number, key: string): number | null {
  const i = ns.indexOf(current);
  if (key === 'ArrowDown' || key === 'ArrowRight') return ns[Math.min(ns.length - 1, i + 1)];
  if (key === 'ArrowUp' || key === 'ArrowLeft') return ns[Math.max(0, i - 1)];
  if (key === 'Home') return ns[0];
  if (key === 'End') return ns[ns.length - 1];
  return null;
}

/**
 * Every round of the match (design doc §7.1): number, W/L as a letter, a break where sides swap and another before
 * overtime (overtime rounds show their side, because sides swap every round), and the yellow marks of findings.
 * One tab stop: arrows, Home and End move the selection (roving tabindex).
 */
export function Ladder({ rounds, selected, onSelect, marks }: {
  rounds: LadderRound[];
  selected: number;
  onSelect: (n: number, via: 'pointer' | 'key') => void;
  marks: Record<number, 'on' | 'dim'>;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const ns = rounds.map((r) => r.n);
  const onKey = (e: KeyboardEvent) => {
    // step from the focused rung, not `selected`: focus moves at once, the selection only after the URL re-renders
    const from = Number((e.target as HTMLElement).closest<HTMLElement>('[data-r]')?.dataset.r ?? selected);
    const n = nextRound(ns, from, e.key);
    if (n === null) return;
    e.preventDefault();
    onSelect(n, 'key');
    ref.current?.querySelector<HTMLButtonElement>(`[data-r="${n}"]`)?.focus();
  };
  return (
    <div className="ladder" ref={ref} role="listbox" aria-label="Rounds (arrow keys move)" onKeyDown={onKey}>
      <div className="ladder-head" aria-hidden="true"><span>Round</span><span>Repeats</span></div>
      {rounds.map((r, i) => (
        <Fragment key={r.n}>
          {i > 0 && r.half !== rounds[i - 1].half && (
            <div className="ladder-break" aria-hidden="true">{r.half === 3 ? 'Overtime' : 'Sides swap'}</div>
          )}
          <button
            type="button" role="option" data-r={r.n} className="rung"
            aria-selected={r.n === selected} tabIndex={r.n === selected ? 0 : -1}
            aria-label={`Round ${r.n}, ${r.side}, ${r.won ? 'W, won' : 'L, lost'}${marks[r.n] ? ', repeated spot' : ''}`}
            onClick={() => onSelect(r.n, 'pointer')}
          >
            <span className="n cond">{r.n}</span>
            <span className={`res ${r.won ? 'w' : 'l'}`}>{r.won ? 'W' : 'L'}</span>
            {r.half === 3 && <span className="ot-side">{r.side === 'attack' ? 'A' : 'D'}</span>}
            <span className="marks">{marks[r.n] && <span className={`mk ${marks[r.n]}`} />}</span>
          </button>
        </Fragment>
      ))}
    </div>
  );
}
