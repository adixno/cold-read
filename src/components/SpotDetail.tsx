import { useState } from 'react';
import { TIME_BUCKETS } from '../types';
import type { ScoutingFile } from '../types';
import type { FilteredSpot } from '../lib/filters';
import { LABELS, fmtDate, pct, plural } from '../lib/format';
import { Modal } from './Modal';
import { Bar, Card, LabelBadge } from './ui';

function whyLabel(fs: FilteredSpot, file: ScoutingFile): string {
  const { spot } = fs;
  const own = spot.rounds / spot.totalRounds;
  const r = file.rule;
  if (spot.label === 'too_few') {
    return r.minRounds === null
      ? `Only ${file.gamesOnMap} earlier ${file.gamesOnMap === 1 ? 'game' : 'games'} on this map: fewer than 3, so no spot gets a stronger label.`
      : `${plural(spot.rounds, 'round')} is under the minimum of ${r.minRounds} for ${plural(file.gamesOnMap, 'earlier game')}.`;
  }
  if (spot.label === 'habit') {
    return `${pct(own)} of their rounds vs ${pct(spot.leagueShare)} for the league: at least ${r.habitMinGapPts} points and ${r.habitMinRatio}× higher, with ${plural(spot.rounds, 'round')} (minimum ${r.minRounds}).`;
  }
  return `${pct(own)} of their rounds vs ${pct(spot.leagueShare)} for the league: not clearly different, with ${plural(spot.rounds, 'round')}.`;
}

export function SpotDetail({ fs, file }: { fs: FilteredSpot | undefined; file: ScoutingFile }) {
  const [open, setOpen] = useState(false);
  if (!fs) {
    return (
      <Card title="Spot details">
        <p className="muted">Select a spot on the map (or in the findings table) to see its label, why it got that label, the rounds behind it and who used it.</p>
      </Card>
    );
  }
  const { spot } = fs;
  const byBucket = new Map<string, number>();
  const byCombo = new Map<string, { player: string; agent: string; ability: string; rounds: number }>();
  for (const c of spot.casts) {
    byBucket.set(c.time, (byBucket.get(c.time) ?? 0) + 1);
    const k = `${c.player}|${c.ability}`;
    const cur = byCombo.get(k) ?? { player: c.player, agent: c.agent, ability: c.ability, rounds: 0 };
    cur.rounds++;
    byCombo.set(k, cur);
  }
  const leagueBucket = (b: string) => spot.leagueRows.filter((r) => r.time === b).reduce((a, r) => a + r.share, 0);
  const gameOf = new Map(file.games.map((g) => [g.g, g]));
  return (
    <Card title={spot.name} aside={<span className="muted small">{spot.side} · {spot.category}</span>}>
      <p><LabelBadge label={spot.label} rounds={spot.rounds} /></p>
      <p className="muted small">{LABELS[spot.label].blurb}</p>
      <p className="small"><strong>Why this label:</strong> {whyLabel(fs, file)}</p>
      <dl className="kv">
        <dt>Opponent</dt>
        <dd>{pct(spot.rounds / spot.totalRounds)} of {spot.totalRounds} {spot.side} rounds ({plural(spot.rounds, 'round')})</dd>
        <dt>League</dt>
        <dd>{pct(spot.leagueShare)}</dd>
        <dt>With current filters</dt>
        <dd>{plural(fs.rounds, 'round')} ({pct(fs.share)}) vs league {pct(fs.leagueShare)}</dd>
      </dl>
      <button className="btn" onClick={() => setOpen(true)}>{fs.rounds === 1 ? 'Show the round behind this spot' : `Show the ${fs.rounds} rounds behind this spot`}</button>

      <h3>When in the round</h3>
      <div className="tscroll" tabIndex={0} role="region" aria-label="When in the round">
      <table className="table compact">
        <thead><tr><th>Time</th><th>Opponent</th><th>League</th><th className="num">Rounds</th></tr></thead>
        <tbody>
          {TIME_BUCKETS.map((b) => {
            const n = byBucket.get(b.id) ?? 0;
            return (
              <tr key={b.id}>
                <td>{b.label}</td>
                <td className="barcell"><Bar value={n / spot.totalRounds} max={0.5} label={`Opponent ${b.label}`} /></td>
                <td className="barcell"><Bar value={leagueBucket(b.id)} max={0.5} tone="muted" label={`League ${b.label}`} /></td>
                <td className="num">{n}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
      </div>
      <p className="muted small">Bars: dark = this team, grey = league (full scale = 50% of rounds). All unfiltered.</p>

      <h3>Who and with what</h3>
      <div className="tscroll" tabIndex={0} role="region" aria-label="Who and with what">
      <table className="table compact">
        <thead><tr><th>Player</th><th>Agent</th><th>Ability</th><th className="num">Rounds</th></tr></thead>
        <tbody>
          {[...byCombo.values()].sort((a, b) => b.rounds - a.rounds).map((v) => (
            <tr key={`${v.player}${v.ability}`}><td>{v.player}</td><td>{v.agent}</td><td>{v.ability}</td><td className="num">{v.rounds}</td></tr>
          ))}
        </tbody>
      </table>
      </div>

      <Modal open={open} onClose={() => setOpen(false)} title={`Rounds behind “${spot.name}” (${spot.side})`} wide>
        <p className="muted small">
          {fs.rounds} of {spot.rounds} rounds match the current filters. Each row is one round in which a player used this spot. Time is seconds into the round (negative = buy phase).
        </p>
        <div className="scrollbox">
          <div className="tscroll" tabIndex={0} role="region" aria-label="Rounds behind this spot">
          <table className="table compact">
            <thead><tr><th>Game</th><th>Round</th><th>Player</th><th>Ability</th><th>Time</th></tr></thead>
            <tbody>
              {fs.casts.map((c) => {
                const g = gameOf.get(c.g);
                return (
                  <tr key={`${c.g}-${c.r}`}>
                    <td>G{c.g}{g && <span className="muted small"> vs {g.vs}, {fmtDate(g.date)}, {g.result} {g.score}</span>}</td>
                    <td>{c.r}</td><td>{c.player} <span className="muted small">({c.agent})</span></td><td>{c.ability}</td>
                    <td>{c.time === 'buy' ? 'buy phase' : `${c.t.toFixed(1)} s`}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          </div>
        </div>
      </Modal>
    </Card>
  );
}
