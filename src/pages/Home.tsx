import './pages.css';
import type { MouseEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import type { Index, MatchFile } from '../types';
import { useForcedEmpty, useIndex, useJson } from '../lib/data';
import { fmtDate } from '../lib/format';
import { buildFindings, findingSentence, type Finding } from '../lib/summary';
import { MapCanvas } from '../board/MapCanvas';
import { FindingView } from '../after/FindingView';
import { ErrorBox } from '../components/ui';

/** The reviewed match with the latest date (index order is not date order). */
export const lastMatch = (index: Index) => [...index.matches].sort((a, b) => b.date.localeCompare(a.date))[0];

/** Every round of the finding's half, counted ones marked (design doc §7.6; strip from Home mockup C). */
function Strip({ f }: { f: Finding }) {
  const first = f.half === 1 ? 1 : 13;
  const rounds = Array.from({ length: f.of }, (_, k) => first + k);
  return (
    <div className="strip" aria-hidden="true">
      {rounds.map((r) => <span key={r} className={`cond${f.rounds.includes(r) ? ' on' : ''}`}>{r}</span>)}
    </div>
  );
}

function Still({ id }: { id: string }) {
  const index = useIndex();
  const info = index.matches.find((m) => m.id === id)!;
  const opp = index.opponents.find((o) => o.id === info.opponentId);
  const map = index.maps.find((m) => m.id === info.mapId);
  const { data, error, retry } = useJson<MatchFile>(`matches/${id}.json`);
  const forcedEmpty = useForcedEmpty();
  if (error) return <ErrorBox message={error} onRetry={retry} />;
  if (!data) return <div className="home-map sk" role="status" aria-label="Loading our last match" />;
  const f = forcedEmpty ? undefined : buildFindings(data)[0];
  const player = f && data.players.find((p) => p.id === f.player);
  const meta = `Last match · ${map?.name ?? info.mapId} vs ${opp?.name ?? info.opponentId} · ${fmtDate(info.date)} · ${info.scoreHome}–${info.scoreAway}`;
  return (
    <figure className="home-still">
      <div className="home-map">
        <MapCanvas mapId={data.mapId} hideCallout={f?.spot ?? null}>
          {f && player && <FindingView finding={f} player={player} animate={false} />}
        </MapCanvas>
      </div>
      <figcaption>
        {f && player ? (
          <>
            <p className="home-claim">{findingSentence(f, `${player.name} (${player.agent})`)} in {f.rounds.length} of {f.of} {f.side} rounds of the {f.half === 1 ? 'first' : 'second'} half.</p>
            <Strip f={f} />
          </>
        ) : <p className="home-claim">No spot was used in 3 or more rounds of a half in our last match.</p>}
        <p className="home-meta">{meta}</p>
      </figcaption>
    </figure>
  );
}

/** Wait (at most 1.5 s) until the new page has drawn its board map, so the browser has an end state to morph to.
    Watches the DOM, not animation frames: the browser runs no frames while a view transition waits for its update. */
function boardDrawn() {
  // the loaded board, not its skeleton: swapping the target out mid-glide makes Chrome cancel the transition
  const has = () => !!document.querySelector('.board:not(.skeleton) .board-map .mapcanvas');
  return new Promise<void>((done) => {
    if (has()) return done();
    const finish = () => { obs.disconnect(); clearTimeout(timer); done(); };
    const obs = new MutationObserver(() => { if (has()) finish(); });
    const timer = setTimeout(finish, 1500);
    obs.observe(document.body, { childList: true, subtree: true });
  });
}

/** Home's map glides into the board's map on the next page (View Transitions; plain navigation where unsupported). */
function useBoardLink() {
  const navigate = useNavigate();
  return (to: string) => (e: MouseEvent) => {
    if (!document.startViewTransition || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    document.startViewTransition(async () => { navigate(to); await boardDrawn(); });
  };
}

export default function Home() {
  const index = useIndex();
  const last = lastMatch(index);
  const glide = useBoardLink();
  return (
    <div className="homepage">
      <div className="home-words">
        <h1>Cold Read shows where a team gets readable, round by round, with the rounds behind every claim.</h1>
        <div className="home-acts">
          {last && <Link className="btn primary cut" to={`/after?match=${last.id}`} onClick={glide(`/after?match=${last.id}`)}>Review our last match</Link>}
          <Link className="btn" to="/before" onClick={glide('/before')}>Scout an opponent</Link>
        </div>
      </div>
      {last && <Still id={last.id} />}
    </div>
  );
}
