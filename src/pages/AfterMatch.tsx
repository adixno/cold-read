import { useEffect, useEffectEvent, useLayoutEffect, useMemo, useState } from 'react';
import { active, arrive, join, land, wave } from '../lib/entrance';
import type { MatchFile } from '../types';
import { useForcedEmpty, useIndex, useJson } from '../lib/data';
import { fmtDate } from '../lib/format';
import { useParamSetter } from '../lib/params';
import { buildFindings } from '../lib/summary';
import { agentIcon } from '../lib/maps-data';
import { Board } from '../board/Board';
import { Ladder } from '../board/Ladder';
import { MapCanvas } from '../board/MapCanvas';
import { ErrorBox } from '../components/ui';
import { FindingList, VISIBLE } from '../after/FindingList';
import { FindingView } from '../after/FindingView';
import { RoundPanel } from '../after/RoundPanel';
import { RoundView } from '../after/RoundView';
import { findingRing, roundEvents } from '../after/model';
import { SHORTCUTS_KEY, shortcutFor } from '../after/shortcuts';
import { useReplay } from '../after/useReplay';

const reducedMotion = () => typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

/** After the match (design doc §7.1): where our own team became readable, on the Tactical board. */
export default function AfterMatch() {
  const index = useIndex();
  const [params, set] = useParamSetter();
  const info = index.matches.find((m) => m.id === params.get('match')) ?? index.matches[0];
  const { data, error, loading, retry } = useJson<MatchFile>(info ? `matches/${info.id}.json` : null);
  const forcedEmpty = useForcedEmpty();
  const findings = useMemo(() => (data && !forcedEmpty ? buildFindings(data) : []), [data, forcedEmpty]);
  const [showAll, setShowAll] = useState(false);
  const [showCallouts, setShowCallouts] = useState(false);
  const [animateKey, setAnimateKey] = useState(0); // bumps to replay the reveal
  const [byKey, setByKey] = useState(false); // number-key picks show the finding at once: no motion on keyboard actions
  const [intro] = useState(() => active('/after')); // first After of the visit: the finding replays as the page's entrance

  const fi = findings.length ? Math.min(findings.length - 1, Math.max(0, Number(params.get('finding')) || 0)) : -1; // a non-number falls back to the first
  const finding = fi >= 0 ? findings[fi] : undefined;
  const view = params.get('view') === 'round' || !finding ? 'round' : 'finding';
  const firstRound = data?.rounds[0]?.n ?? 1;
  const asked = Number(params.get('round'));
  const round = data?.rounds.some((r) => r.n === asked) ? asked : (finding?.rounds[0] ?? firstRound); // a round the match never had falls back
  const events = useMemo(() => (data ? roundEvents(data, round) : []), [data, round]);
  const replay = useReplay(events.length, `${info?.id}-${round}`);

  const pickFinding = (i: number, fromKey = false) => { set({ finding: String(i), round: String(findings[i].rounds[0]), view: undefined }); setByKey(fromKey); setAnimateKey((k) => k + 1); };
  const pickRound = (n: number) => {
    set({ round: String(n), view: 'round' });
    // on a phone the map sits below the ladder: bring it into view so the tap visibly does something
    if (matchMedia('(max-width: 699px)').matches) requestAnimationFrame(() => document.querySelector('.board-map .mapcanvas')?.scrollIntoView({ block: 'nearest', behavior: reducedMotion() ? 'auto' : 'smooth' }));
  };
  const toggleReplay = () => { if (view !== 'round') set({ view: 'round' }); replay.toggle(); };

  // preload portraits so no image decodes during the reveal
  useEffect(() => {
    if (!data) return;
    for (const p of data.players) { const src = agentIcon(p.agent); if (src) new Image().src = src; }
  }, [data]);

  // After's entrance (lib/entrance.ts): the top finding replays slower, its counted rounds dropping into place, and each
  // repeated round's mark lights down the ladder the moment its dot lands; the finding cards follow the title in.
  const introRounds = finding ? [...finding.points].sort((a, b) => a.round - b.round).map((p) => p.round) : [];
  const introTimes = intro && animateKey === 0 && view === 'finding' ? wave(introRounds.length, 460, 130, 5, 75) : undefined;
  useLayoutEffect(() => {
    if (!data || !introTimes) return;
    const play = join('/after');
    if (!play) return;
    play(document.querySelector('.board-head'), [{ opacity: 0, transform: arrive() }, { opacity: 1, transform: 'none' }], { duration: 560 });
    play(document.querySelector('.board-map .mapcanvas'), [{ opacity: 0, transform: 'scale(1.015)' }, { opacity: 1, transform: 'none' }], { duration: 600 });
    const cards = [...document.querySelectorAll('.findings .finding')];
    const at = wave(cards.length, 120, 80, 10, 35);
    cards.forEach((c, i) => play(c, [{ opacity: 0, transform: 'translateY(14px)' }, { opacity: 1, transform: 'none' }], { duration: 520, delay: at[i] }));
    document.querySelectorAll<HTMLElement>('.rung').forEach((rung) => {
      const mk = rung.querySelector('.mk');
      if (!mk) return;
      const k = introRounds.indexOf(Number(rung.dataset.r));
      if (mk.classList.contains('on') && k >= 0) {
        play(mk, land('rotate(45deg)', 1.5, 0.85), { duration: 520, delay: introTimes[k], easing: 'linear' }); // keeps the diamond's rotation and resting size (board.css)
      } else {
        // other findings' marks light with their own round, so the ladder never gives the answer away early
        play(mk, [{ opacity: 0 }, { opacity: 1 }], { duration: 200, delay: k >= 0 ? introTimes[k] : 300 });
      }
    });
  }, [!!data]); // once, when the data first arrives: the entrance is a one-time showcase

  // keyboard shortcuts: one listener for the page's life; the handler always reads the latest state
  const onKey = useEffectEvent((e: KeyboardEvent) => {
    const t = e.target as HTMLElement;
    const s = shortcutFor(e, { tagName: t.tagName, isContentEditable: t.isContentEditable, insideMain: !!t.closest?.('main') || t === document.body }, localStorage.getItem(SHORTCUTS_KEY) !== 'off', showAll ? findings.length : Math.min(VISIBLE, findings.length));
    if (!s) return;
    e.preventDefault();
    if (s.kind === 'finding') pickFinding(s.index, true);
    else if (s.kind === 'replay') toggleReplay();
    else if (s.kind === 'back') { replay.stop(); if (finding) set({ view: undefined }); }
    else setShowCallouts((v) => !v);
  });
  useEffect(() => {
    const handler = (e: KeyboardEvent) => onKey(e);
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, []);

  if (!info) return <div className="board-msg"><h1 className="cond board-title">{TITLE}</h1><p>No matches available.</p></div>;
  if (error) return <div className="board-msg"><h1 className="cond board-title">{TITLE}</h1><ErrorBox message={error} onRetry={retry} /></div>;
  if (loading || !data) return <AfterSkeleton />;

  const opp = index.opponents.find((o) => o.id === info.opponentId);
  const won = info.scoreHome > info.scoreAway;
  const player = finding ? data.players.find((p) => p.id === finding.player) : undefined;
  const marks: Record<number, 'on' | 'dim'> = {};
  findings.forEach((f, i) => f.rounds.forEach((r) => { if (i === fi) marks[r] = 'on'; else if (!marks[r]) marks[r] = 'dim'; }));
  const animate = !reducedMotion() && !byKey;
  const startSide = data.rounds[0]?.homeSide === 'attack' ? 'we attacked first' : 'we defended first';
  const link = `${import.meta.env.BASE_URL}after?match=${info.id}${finding ? `&finding=${fi}` : ''}&round=${round}`;

  return (
    <Board
      map={
        <>
          <div className="maphead">
            {view === 'finding' && finding && player
              ? <><b>Where {player.name} {finding.kind === 'setup' ? 'set up' : 'stood'} in each {finding.side} round</b><span>Numbers are rounds · {finding.rounds.length} of {finding.of} inside the circle</span></>
              : <><b>Round {round}: last known positions by about 20 s</b><span>Diamonds are setups, crosses are kills</span></>}
          </div>
          <MapCanvas mapId={info.mapId} hotCallout={finding?.spot ?? null} hideCallout={view === 'finding' ? finding?.spot : null} showAllCallouts={showCallouts}>
            {view === 'finding' && finding && player
              ? <FindingView key={`${fi}-${animateKey}`} finding={finding} player={player} animate={animate} times={introTimes} showcase={!!introTimes} />
              : <RoundView match={data} round={round} events={events} current={replay.playing ? replay.current : -1} ring={finding?.rounds.includes(round) ? findingRing(finding.points) : undefined} />}
          </MapCanvas>
        </>
      }
      column={<Ladder rounds={data.rounds.map((r) => ({ n: r.n, won: r.winner === 'home', side: r.homeSide, half: r.half }))} selected={round} onSelect={(n) => pickRound(n)} marks={marks} />}
      head={
        <>
          <h1 className="cond board-title">{TITLE}</h1>
          <p className="meta">{index.maps.find((m) => m.id === info.mapId)?.name ?? info.mapId}, {fmtDate(info.date)} · <b className={won ? 'won' : 'lost'}>{won ? 'Won' : 'Lost'} {info.scoreHome}–{info.scoreAway}</b> vs {opp?.name ?? 'opponent'} · {startSide}</p>
        </>
      }
      side={
        <>
          <h2 className="sr-only">Findings</h2>
          <FindingList findings={findings} players={data.players} selected={view === 'finding' ? fi : -1} showAll={showAll} onSelect={(i) => pickFinding(i)} onShowAll={() => setShowAll(true)} />
        </>
      }
      below={<RoundPanel match={data} round={round} events={events} current={replay.playing ? replay.current : -1} playing={replay.playing} onToggle={toggleReplay} findingLink={link} />}
    />
  );
}

const TITLE = 'Where we got readable';

/** Still shapes of the board while the match loads (no shimmer). */
function AfterSkeleton() {
  return (
    <div className="board skeleton" role="status" aria-label="Loading the match">
      <section className="board-map"><div className="mapcanvas" /></section>
      <section className="board-col">{Array.from({ length: 12 }, (_, i) => <div key={i} className="sk-row" />)}</section>
      <header className="board-head"><h1 className="cond board-title">{TITLE}</h1></header>
      <section className="board-side">{Array.from({ length: 3 }, (_, i) => <div key={i} className="sk-finding" />)}</section>
    </div>
  );
}
