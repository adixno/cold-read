import './after.css';
import type { PlayerRef } from '../types';
import { abilityMix, type Finding } from '../lib/summary';
import { Link } from 'react-router-dom';
import { Portrait } from '../board/Portrait';

export const RULE = 'Same setup or standing spot in 3 or more rounds of one half';
export const EMPTY = 'No setup or standing spot was repeated in 3 or more rounds of a half in this match.';
export const VISIBLE = 6;

/** The answer to "where did we get readable": the findings, setups first (design doc §7.1). */
export function FindingList({ findings, players, selected, showAll, onSelect, onShowAll }: {
  findings: Finding[];
  players: PlayerRef[];
  selected: number;
  showAll: boolean;
  onSelect: (i: number) => void;
  onShowAll: () => void;
}) {
  const shown = showAll ? findings : findings.slice(0, VISIBLE);
  const who = (id: string) => players.find((p) => p.id === id);
  return (
    <div className="findings">
      <p className="rule"><span className="mk" aria-hidden="true" />{RULE} <Link className="learn" to="/methodology">How is this counted?<span aria-hidden="true"> →</span></Link></p>
      {findings.length === 0 && <p className="empty">{EMPTY}</p>}
      {shown.map((f, i) => {
        const p = who(f.player);
        const name = p?.name ?? 'Unknown player';
        return (
          <button key={`${f.player}-${f.half}-${f.spot}-${f.kind}`} type="button" className={`finding${i === selected ? ' cut' : ''}`} aria-pressed={i === selected} onClick={() => onSelect(i)}>
            {p && <Portrait agent={p.agent} name={p.name} team={p.team} size={40} />}
            <span className="what">
              <span className="sentence">{f.kind === 'setup' ? <>{name} set up at <span className="spot">{f.spot}</span></> : <>{name} held <span className="spot">{f.spot}</span></>}</span>
              <small>{p?.agent ?? ''} · {f.side} half{f.kind === 'setup' && f.abilities.length ? ` · ${abilityMix(f)}` : ' · 20 s into the round'}</small>
            </span>
            <span className="count cond">{f.rounds.length}<em>of {f.of}</em></span>
          </button>
        );
      })}
      {!showAll && findings.length > VISIBLE && <button type="button" className="btn showall" onClick={onShowAll}>Show all ({findings.length})</button>}
    </div>
  );
}
