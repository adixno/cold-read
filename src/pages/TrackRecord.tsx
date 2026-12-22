import './pages.css';
import { Fragment, useLayoutEffect, useState } from 'react';
import { countText, whenSeen } from '../lib/entrance';
import { Count } from '../components/Count';
import type { TrackMatch, TrackRecordFile } from '../types';
import { useForcedEmpty, useIndex, useJson } from '../lib/data';
import { fmtDate, pct, plural } from '../lib/format';
import { scatterDomain, summariseTrack } from '../lib/track';
import { Scatter } from '../components/Charts';
import { Empty, ErrorBox, LabelBadge, Loading } from '../components/ui';

const TOLERANCE = 0.1;

/** Two short bars, predicted above actual, on the scatter's scale (design doc §7.3). The text carries the numbers. */
function Pair({ predicted, actual, league, max }: { predicted: number; actual: number; league?: number; max: number }) {
  return (
    <span className="pair">
      <span className="pair-row"><span className="pair-k">Predicted</span><span className="pair-bar" aria-hidden="true"><i className="pred" style={{ width: `${(predicted / max) * 100}%` }} /></span><span className="pair-v cond">{pct(predicted)}</span></span>
      <span className="pair-row"><span className="pair-k">Actual</span><span className="pair-bar" aria-hidden="true"><i className="act" style={{ width: `${(actual / max) * 100}%` }} /></span><span className="pair-v cond">{pct(actual)}</span></span>
      {league !== undefined && <span className="pair-row"><span className="pair-k">League</span><span className="pair-bar" aria-hidden="true"><i className="lg" style={{ width: `${(league / max) * 100}%` }} /></span><span className="pair-v cond">{pct(league)}</span></span>}
    </span>
  );
}

function MatchRows({ m, mapName, max, scored }: { m: TrackMatch; mapName: string; max: number; scored: boolean }) {
  const [open, setOpen] = useState(false);
  const hits = m.findings.filter((f) => f.hit).length;
  const id = `tr-${m.id}`;
  return (
    <>
      <tr className={open ? 'open' : ''}>
        <th scope="row">
          <button type="button" className="expander" aria-expanded={open} aria-controls={id} aria-label={`${m.opponent}, ${mapName}, ${fmtDate(m.date)}`} onClick={() => setOpen(!open)}>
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
          {open && <ul className="preds">{/* drawn only when open: all 160 up front cost ~1 s of render on every visit */}
            {m.findings.map((f) => (
              <li key={f.text + f.side}>
                <span className="pred-what">{f.text}<span className="pred-sub">{f.side === 'defence' ? 'Defence' : 'Attack'} · {plural(f.rounds, 'round')} · <LabelBadge label={f.label} showCount={false} /></span>{scored && <span className="pred-sub">League guess: {f.leagueHit ? 'hit' : 'miss'}</span>}</span>
                <Pair predicted={f.predictedShare} actual={f.actualShare} league={scored ? f.leagueShare : undefined} max={max} />
                <span className={`res ${f.hit ? 'hit' : 'miss'}`}>{f.hit ? 'hit' : 'miss'}</span>
              </li>
            ))}
          </ul>}
        </td>
      </tr>
    </>
  );
}

/** Checked against past matches: a section of Method (it was its own tab). Leads with every scouted team's games and
    keeps the Cloud9 maps as a worked example. Headings start at h3 under Method's h2. */
export function TrackRecordSection() {
  const index = useIndex();
  const { data, error, loading, retry } = useJson<TrackRecordFile>('trackrecord.json');
  const forcedEmpty = useForcedEmpty();
  const sum = data ? summariseTrack(data) : undefined;
  const points = data ? data.matches.flatMap((m) => m.findings.map((f) => ({
    x: f.predictedShare, y: f.actualShare, hit: f.hit,
    tip: `${m.opponent}: ${f.text} (${f.side}), predicted ${pct(f.predictedShare)}, actual ${pct(f.actualShare)}`,
  }))) : [];
  const domain = scatterDomain(points);
  const scored = !!data && data.matches.every((m) => m.findings.every((f) => f.leagueShare !== undefined)); // older data has no league guess
  // the first time this section scrolls into view, its counts run up together (lib/entrance.ts)
  useLayoutEffect(() => whenSeen(document.querySelector('#track .tr-sum'), 'track',
    (play, onStart) => document.querySelectorAll<HTMLElement>('#track .tr-sum .count-run').forEach((run, k) => countText(play, run, k * 120, 1100, onStart))), [data]);
  return (
    <>
      <p>{index.demo
        ? 'Placeholder demo numbers. They show how this section will look once real backtests are supplied.'
        : 'For each game, a team’s habits were rebuilt from its earlier games only, then compared with what it did in that game. Misses included.'}</p>
      {loading && <Loading what="track record" />}
      {error && <ErrorBox message={error} onRetry={retry} />}
      {data && forcedEmpty && <Empty title="No track record yet" body="Predictions appear here once a past match has been scored." />}
      {data && sum && !forcedEmpty && (
        <>
          {data.allTeams && (() => { const a = data.allTeams; const pc = (v: number) => `${Math.round((v / a.total) * 100)}%`; return (
            <>
              <p className="tr-sum">Rebuilt from earlier games only (the team’s and the league’s), Cold Read’s predicted share of rounds landed within 10 points, about one round, of what happened in <b className="cond"><Count text={a.hits.toLocaleString('en')} /></b> of {a.total.toLocaleString('en')} findings ({pc(a.hits)}), against <b className="cond"><Count text={a.leagueHits.toLocaleString('en')} /></b> ({pc(a.leagueHits)}) for the league share at the same spot: <b className="cond"><Count text={`${a.gap > 0 ? '+' : ''}${a.gap} points`} /></b>.</p>
              <p>Average miss {a.err} points against {a.leagueErr}. Spots flagged “Their habit” were used above the league rate in {a.habitAbove} of {a.habits} later games ({Math.round((a.habitAbove / a.habits) * 100)}%).</p>
              <p className="muted">95% range {a.gapLo} to {a.gapHi} points resampling the {a.games} games, and {a.teamLo} to {a.teamHi} resampling the {a.teams} teams: with {a.teams} teams it is a lean, not proof. How we got here: this check was added after the Cloud9 maps alone (below) came out close, and a review then made the league guess and the labels use earlier games only, which widened the gap.</p>
            </>
          ); })()}
          <p className={data.allTeams ? '' : 'tr-sum'}>{data.allTeams ? 'The Cloud9 maps below are a worked example: ' : 'Within 10 points of what happened: '}<b className="cond">Cold Read {sum.hits} of {sum.total}</b>{scored && <>, <b className="cond">league average {sum.leagueHits} of {sum.total}</b></>}, across {plural(data.matches.length, 'Cloud9 map')}.{!data.allTeams && <span className="muted"> This is a small spot-check; the tested gain above comes from a larger test on 2026 games.</span>}</p>
          <h3 id="tr-matches">Maps</h3>
          <div className="tscroll" tabIndex={0} role="region" aria-labelledby="tr-matches"><table className="dtable tr-table">
            <thead><tr><th scope="col">Opponent</th><th scope="col" className="tr-wide">Map</th><th scope="col" className="tr-wide">Date</th><th scope="col" className="num">Findings checked</th><th scope="col" className="num">Hits</th><th scope="col" className="num">Misses</th></tr></thead>
            <tbody>
              {data.matches.map((m) => <Fragment key={m.id}><MatchRows m={m} mapName={index.maps.find((x) => x.id === m.mapId)?.name ?? m.mapId} max={domain} scored={scored} /></Fragment>)}
            </tbody>
          </table></div>
          <h3 id="tr-chart">Predicted against actual</h3>
          <Scatter title="Every finding: the share of rounds we expected, and the share they played" points={points} tolerance={TOLERANCE} domain={domain} />
          <p className="muted">{data.howTested} {data.hitRule}{scored && ' The league guess is scored the same way.'}</p>
        </>
      )}
    </>
  );
}
