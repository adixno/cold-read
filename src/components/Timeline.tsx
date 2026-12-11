import { useRef, useState } from 'react';
import type { MatchFile } from '../types';

interface Props {
  match: MatchFile;
  round: number;
  onSelect: (n: number) => void;
  half: 0 | 1 | 2 | 3;
  onPlayer?: (id: string) => void;
}

export function Timeline({ match, round, onSelect, half, onPlayer }: Props) {
  const home = match.players.filter((p) => p.team === 'home');
  const rounds = match.rounds.filter((r) => half === 0 || r.half === half);
  const spotName = new Map(match.spots.map((s) => [s.id, s.name]));
  const [focusRow, setFocusRow] = useState(0);
  const grid = useRef<HTMLDivElement>(null);

  const focusCell = (n: number, row: number) => {
    requestAnimationFrame(() => grid.current?.querySelector<HTMLElement>(`[data-r="${n}"][data-row="${row}"]`)?.focus());
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    const t = (e.target as HTMLElement).closest<HTMLElement>('[data-r]');
    if (!t) return;
    const n = Number(t.dataset.r);
    const row = Number(t.dataset.row);
    const i = rounds.findIndex((r) => r.n === n);
    let ni = i;
    let nrow = row;
    if (e.key === 'ArrowRight') ni = Math.min(rounds.length - 1, i + 1);
    else if (e.key === 'ArrowLeft') ni = Math.max(0, i - 1);
    else if (e.key === 'ArrowDown') nrow = Math.min(home.length - 1, row + 1);
    else if (e.key === 'ArrowUp') nrow = Math.max(0, row - 1);
    else if (e.key === 'Home') ni = 0;
    else if (e.key === 'End') ni = rounds.length - 1;
    else if (e.key === 'Enter') {
      // open the round: select it, then move focus to its minimap
      e.preventDefault();
      onSelect(n);
      requestAnimationFrame(() => document.getElementById('round-minimap')?.focus());
      return;
    } else return;
    e.preventDefault();
    setFocusRow(nrow);
    onSelect(rounds[ni].n);
    focusCell(rounds[ni].n, nrow);
  };

  return (
    <div className="timeline-wrap">
      <div
        ref={grid}
        className="timeline"
        role="grid"
        aria-label="Round timeline. Arrow keys move between rounds and players; Enter opens the round's minimap."
        style={{ gridTemplateColumns: `130px repeat(${rounds.length}, minmax(30px, 1fr))` }}
        onKeyDown={onKeyDown}
      >
        <div className="tl-corner" role="presentation" />
        {rounds.map((r) => (
          <button
            key={r.n}
            role="columnheader"
            tabIndex={-1}
            className={`tl-head ${r.n === round ? 'sel' : ''} ${r.n === 13 || r.n === 25 ? 'halfstart' : ''} ${r.winner === 'home' ? 'won' : 'lost'}`}
            onClick={() => onSelect(r.n)}
            aria-label={`Round ${r.n}, ${r.homeSide}, ${r.winner === 'home' ? 'won' : 'lost'}`}
            title={`Round ${r.n} · ${r.homeSide} · ${r.winner === 'home' ? 'won' : 'lost'}`}
          >
            <span className="rn">{r.n}</span>
            <span className="rs">{r.homeSide === 'attack' ? 'A' : 'D'}</span>
            <span className="rw" aria-hidden="true">{r.winner === 'home' ? '✓' : '✗'}</span>
          </button>
        ))}
        {home.map((p, row) => (
          <div key={p.id} role="row" className="tl-row">
            <div className="tl-player" role="rowheader">
              <button className="linkbtn" onClick={() => onPlayer?.(p.id)} aria-label={`${p.name}, ${p.agent}: open player detail`}><strong>{p.name}</strong></button>
              <span className="muted small">{p.agent}</span>
            </div>
            {rounds.map((r) => {
              const cell = match.timeline[p.id]?.find((c) => c.round === r.n);
              const f = cell?.flag;
              const sName = cell?.spot ? spotName.get(cell.spot) : undefined;
              const label = `${p.name}, round ${r.n}: ${sName ? `${cell?.spotType === 'utility' ? 'sentinel utility at' : 'stood at'} ${sName}` : 'no spot recorded'}${f ? `. Flagged: ${f.nth}th use this half` : ''}`;
              return (
                <button
                  key={r.n}
                  role="gridcell"
                  data-r={r.n}
                  data-row={row}
                  tabIndex={r.n === round && row === focusRow ? 0 : -1}
                  onFocus={() => setFocusRow(row)}
                  onClick={() => onSelect(r.n)}
                  className={`tl-cell ${r.n === round ? 'sel' : ''} ${r.n === 13 || r.n === 25 ? 'halfstart' : ''} ${f ? `flag flag-${f.type}` : ''}`}
                  aria-label={label}
                  aria-selected={r.n === round}
                  title={label}
                >
                  {f ? <span aria-hidden="true">{f.type === 'utility' ? '▲' : '◆'}</span> : <span className="dot" aria-hidden="true">·</span>}
                </button>
              );
            })}
          </div>
        ))}
      </div>
      <ul className="legend small">
        <li><span className="flag-utility sample">▲</span> Repeated sentinel utility spot</li>
        <li><span className="flag-position sample">◆</span> Repeated standing spot (20 s in)</li>
        <li><span className="dot sample">·</span> Spot not yet repeated 3+ times</li>
        <li>A / D = attack / defence · ✓ ✗ = round won / lost</li>
        <li>Gap in the grid = half-time, and again before overtime</li>
        <li>Blue outline = selected round (shown in the minimap)</li>
        <li>Keyboard: arrow keys move, Enter jumps to the round's minimap</li>
      </ul>
    </div>
  );
}
