import './after.css';
import { useEffect, useRef, useState } from 'react';
import type { MatchFile } from '../types';
import { clock, type ReplayEvent } from './model';

/** The selected round: side, result, event list, Replay and Copy link (design doc §7.1, §6 Micro-interactions). */
export function RoundPanel({ match, round, events, current, playing, onToggle, findingLink }: {
  match: MatchFile; round: number; events: ReplayEvent[]; current: number; playing: boolean; onToggle: () => void; findingLink: string;
}) {
  const r = match.rounds.find((x) => x.n === round);
  const [copied, setCopied] = useState(false);
  const list = useRef<HTMLOListElement>(null);
  useEffect(() => { list.current?.querySelector('.now')?.scrollIntoView({ block: 'nearest' }); }, [current]);
  useEffect(() => { if (!copied) return; const id = window.setTimeout(() => setCopied(false), 1600); return () => window.clearTimeout(id); }, [copied]);
  if (!r) return null;
  const unknown = match.players.filter((p) => { const q = r.positions.find((x) => x.player === p.id); return !q || q.x === null; });
  const copy = () => {
    const url = new URL(findingLink, window.location.origin).toString();
    void navigator.clipboard?.writeText(url).then(() => setCopied(true));
  };
  return (
    <div className="roundpanel">
      <div className="rp-head">
        <h2 className="rp-title">Round {round}</h2>
        <span>{r.homeSide === 'attack' ? 'Attack' : 'Defence'} · {r.winner === 'home' ? 'won' : 'lost'}</span>
        <button type="button" className="btn primary cut swap" aria-pressed={playing} onClick={onToggle}>
          <span className={`glyph ${playing ? 'stop' : 'play'}`} aria-hidden="true" />
          <span key={playing ? 'stop' : 'play'} className="swap-in">{playing ? 'Stop replay' : 'Replay round'}</span>
        </button>
      </div>
      <ol className="events" ref={list} tabIndex={0} aria-label="Round events" aria-live={playing ? 'off' : 'polite'}>{/* scrolls: reachable by keyboard */}
        {events.map((e, k) => (
          <li key={k} className={k === current ? 'now' : undefined}><b className="cond">{clock(e.t)}</b><span>{e.text}</span></li>
        ))}
        {events.length === 0 && <li><span>No setups, kills or plant recorded in this round.</span></li>}
      </ol>
      {unknown.length > 0 && <p className="unknown">{unknown.map((p) => `${p.name}: position unknown`).join(' · ')}</p>}
      {!playing && current === events.length - 1 && events.length > 0 && <p className="sr-only" role="status">Replay finished: {events.length} events</p>}
      <div className="rp-foot">
        <button type="button" className="btn copy swap" onClick={copy}>
          {copied && <svg className="check" width="14" height="14" viewBox="0 0 14 14" aria-hidden="true"><path d="M2 7.5l3 3 7-7" /></svg>}
          <span key={copied ? 'y' : 'n'} className="swap-in">{copied ? 'Copied' : 'Copy link to this finding'}</span>
        </button>
      </div>
      <p className="note">Positions are where each player stood when they used the ability, not where it landed. A repeated spot is something an opponent could read; it does not mean it lost the round.</p>
    </div>
  );
}
