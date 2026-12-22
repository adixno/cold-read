import './pages.css';
import { useLayoutEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { active, arrive, join, land, wave } from '../lib/entrance';
import type { MatchFile } from '../types';
import { useForcedEmpty, useIndex, useJson } from '../lib/data';
import { fmtDate } from '../lib/format';
import { buildFindings, findingSentence, type Finding } from '../lib/summary';
import { MapCanvas } from '../board/MapCanvas';
import { lastMatch } from '../lib/maps';
import { FindingView } from '../after/FindingView';
import { ErrorBox } from '../components/ui';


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
  return <StillView data={data} f={f} player={player} meta={`Last match · ${map?.name ?? info.mapId} vs ${opp?.name ?? info.opponentId} · ${fmtDate(info.date)} · ${info.scoreHome}–${info.scoreAway}`} />;
}

/** Home's entrance (lib/entrance.ts), the first time Home is drawn in a visit: the headline rises, then the last match
    replays: the ring closes, every round of the half lands in order (a wave that quickens), counted rounds drop in and
    overshoot, and each square of the round strip lights with its round while the count rolls up. */
function StillView({ data, f, player, meta }: { data: MatchFile; f: Finding | undefined; player: MatchFile['players'][number] | undefined; meta: string }) {
  const [show] = useState(() => !!f && !!player && active('/'));
  const rounds = f ? [...f.points].sort((a, b) => a.round - b.round).map((p) => p.round) : [];
  const times = show ? wave(rounds.length, 560, 160, 6, 95) : undefined;
  useLayoutEffect(() => {
    if (!show || !times) return;
    const play = join('/');
    if (!play) return;
    const end = times[times.length - 1] ?? 0;
    play(document.querySelector('.home-map .mapcanvas'), [{ opacity: 0, transform: 'scale(1.015)' }, { opacity: 1, transform: 'none' }], { duration: 600 }); // the board arrives first; the rounds land on it
    play(document.querySelector('.home-claim'), [{ opacity: 0, transform: 'translateY(8px)' }, { opacity: 1, transform: 'none' }], { duration: 500, delay: end + 150 }); // the sentence states the result: after the count reaches it
    play(document.querySelector('.home-meta'), [{ opacity: 0 }, { opacity: 1 }], { duration: 500, delay: end + 250 });
    document.querySelectorAll<HTMLElement>('.strip span').forEach((sq) => {
      const k = rounds.indexOf(Number(sq.textContent));
      if (k < 0) return;
      play(sq, sq.classList.contains('on') ? land('', 1.25) : [{ opacity: 0.15 }, { opacity: 1 }], { duration: sq.classList.contains('on') ? 460 : 200, delay: times[k], easing: 'linear' });
    });
  }, [show]); // once: the entrance is decided on the first render

  return (
    <figure className="home-still">
      <div className="home-map">
        <MapCanvas mapId={data.mapId} hideCallout={f?.spot ?? null}>
          {f && player && <FindingView finding={f} player={player} animate={show} times={times} showcase={show} />}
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

export default function Home() {
  const index = useIndex();
  const last = lastMatch(index);
  useLayoutEffect(() => { // the headline part of Home's entrance; the replay joins it when the match data arrives
    const play = join('/');
    if (!play) return;
    const words = document.querySelector('.home-words');
    play(words?.querySelector('h1'), [{ opacity: 0, transform: arrive(22) }, { opacity: 1, transform: 'none' }], { duration: 760 });
    play(words?.querySelector('.home-acts'), [{ opacity: 0, transform: arrive(12) }, { opacity: 1, transform: 'none' }], { duration: 600, delay: 160 });
  }, []);
  return (
    <div className="homepage">
      <div className="home-words">
        <h1>See where your team was predictable last match, and what an opponent repeats on each map.</h1>
        <div className="home-acts">
          {last && <Link className="btn primary cut" to={`/after?match=${last.id}`}>Review our last match</Link>}
          <Link className="btn" to="/before">Scout an opponent</Link>
        </div>
      </div>
      {last && <Still id={last.id} />}
    </div>
  );
}
