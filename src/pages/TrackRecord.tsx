import './pages.css';
import { Fragment, useState } from 'react';
import { Link } from 'react-router-dom';
import type { TrackMatch, TrackRecordFile } from '../types';
import { useForcedEmpty, useIndex, useJson } from '../lib/data';
import { fmtDate, pct, plural } from '../lib/format';
import { scatterDomain, summariseTrack } from '../lib/track';
import { Scatter } from '../components/Charts';
import { Empty, ErrorBox, LabelBadge, Loading, PageHeader } from '../components/ui';

const TOLERANCE = 0.1;

/** Two short bars, predicted above actual, on the scatter's scale (design doc §7.3). The text carries the numbers. */
function Pair({ predicted, actual, league, max }: { predicted: number; actual: number; league: number; max: number }) {
  return (
    <span className="pair">
      <span className="pair-row"><span className="pair-k">Predicted</span><span className="pair-bar" aria-hidden="true"><i className="pred" style={{ width: `${(predicted / max) * 100}%` }} /></span><span className="pair-v cond">{pct(predicted)}</span></span>
      <span className="pair-row"><span className="pair-k">Actual</span><span className="pair-bar" aria-hidden="true"><i className="act" style={{ width: `${(actual / max) * 100}%` }} /></span><span className="pair-v cond">{pct(actual)}</span></span>
      <span className="pair-row"><span className="pair-k">League</span><span className="pair-bar" aria-hidden="true"><i className="lg" style={{ width: `${(league / max) * 100}%` }} /></span><span className="pair-v cond">{pct(league)}</span></span>
    </span>
  );
}

function MatchRows({ m, mapName, max }: { m: TrackMatch; mapName: string; max: number }) {
  const [open, setOpen] = useState(false);
  const hits = m.findings.filter((f) => f.hit).length;
  const id = `tr-${m.id}`;
  return (
    <>
      <tr className={open ? 'open' : ''}>
        <th scope="row">
          <button type="button" className="expander" aria-expanded={open} aria-controls={id} onClick={() => setOpen(!open)}>
            <span className="chev" aria-hidden="true" /><span>{m.opponent}<span className="tr-narrow">{mapName} · {fmtDate(m.date)}</span></span>
          </button>
        </th>
        <td className="tr-wide">{mapName}</td>
        <td className="tr-wide">{fmtDate(m.date)}</td>
        <td className="num cond">{m.findings.length}</td>
        <td className="num cond">{hits}</td>
        <td className="num cond">{m.findings.length - hits}</td>
      </tr>
      <tr id={id} className="detail-row" hidden={!open}>
        <td colSpan={6}>
          <ul className="preds">
            {m.findings.map((f) => (
              <li key={f.text + f.side}>
                <span className="pred-what">{f.text}<span className="pred-sub">{f.side === 'defence' ? 'Defence' : 'Attack'} · {plural(f.rounds, 'round')} · <LabelBadge label={f.label} showCount={false} /></span><span className="pred-sub">League guess: {f.leagueHit ? 'hit' : 'miss'}</span></span>
                <Pair predicted={f.predictedShare} actual={f.actualShare} league={f.leagueShare} max={max} />
                <span className={`res ${f.hit ? 'hit' : 'miss'}`}>{f.hit ? 'hit' : 'miss'}</span>
              </li>
            ))}
          </ul>
        </td>
      </tr>
    </>
  );
}

export default function TrackRecord() {
  const index = useIndex();
  const { data, error, loading, retry } = useJson<TrackRecordFile>('trackrecord.json');
  const forcedEmpty = useForcedEmpty();
  const sum = data ? summariseTrack(data) : undefined;
  const points = data ? data.matches.flatMap((m) => m.findings.map((f) => ({
    x: f.predictedShare, y: f.actualShare, hit: f.hit,
    tip: `${m.opponent}: ${f.text} (${f.side}), predicted ${pct(f.predictedShare)}, actual ${pct(f.actualShare)}`,
  }))) : [];
  const domain = scatterDomain(points);
  return (
    <div className="doc wide">
      <PageHeader title="Track record" sub="What Cold Read said before past matches, next to what happened. Misses included." />
      <p className="doc-note">{index.demo
        ? 'Placeholder demo numbers. They show how this page will look once real backtests are supplied.'
        : 'Computed from the local GRID data: for each Cloud9 game, the opponent’s habits were rebuilt from earlier games only, then compared with what they did in that game.'}</p>
      {loading && <Loading what="track record" />}
      {error && <ErrorBox message={error} onRetry={retry} />}
      {data && forcedEmpty && <Empty title="No track record yet" body="Predictions appear here once a past match has been scored." />}
      {data && sum && !forcedEmpty && (
        <>
          <p className="tr-sum"><b className="cond">{sum.hits} of {sum.total}</b> predictions held up across {plural(data.matches.length, 'match', 'matches')}. Guessing the league average for the same spots held up <b className="cond">{sum.leagueHits} of {sum.total}</b>. <span className="muted">{data.hitRule} The league guess is scored the same way.</span></p>
          <div className="tr-grid">
            <section aria-labelledby="tr-matches">
              <h2 id="tr-matches">Matches</h2>
              <div className="tscroll"><table className="dtable tr-table">
                <thead><tr><th scope="col">Opponent</th><th scope="col" className="tr-wide">Map</th><th scope="col" className="tr-wide">Date</th><th scope="col" className="num">Predictions</th><th scope="col" className="num">Hits</th><th scope="col" className="num">Misses</th></tr></thead>
                <tbody>
                  {data.matches.map((m) => <Fragment key={m.id}><MatchRows m={m} mapName={index.maps.find((x) => x.id === m.mapId)?.name ?? m.mapId} max={domain} /></Fragment>)}
                </tbody>
              </table></div>
            </section>
            <section aria-labelledby="tr-chart">
              <h2 id="tr-chart">Predicted against actual</h2>
              <Scatter title="Every prediction: the share of rounds we expected, and the share they played" points={points} tolerance={TOLERANCE} domain={domain} />
            </section>
          </div>
          <section className="doc-sec">
            <h2>How this was tested</h2>
            <p>{data.howTested}</p>
            <p>How the labels and the blend are made: <Link to="/methodology">Method</Link>.</p>
          </section>
        </>
      )}
    </div>
  );
}
