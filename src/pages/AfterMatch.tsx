import { useMemo, useState } from 'react';
import type { MatchFile } from '../types';
import { useCostEnabled, useForcedEmpty, useIndex, useJson } from '../lib/data';
import { fmtDate, pct } from '../lib/format';
import { useParamSetter } from '../lib/params';
import { buildFindings, findingSentence } from '../lib/summary';
import { GroupedBars, LineChart } from '../components/Charts';
import { Minimap } from '../components/Minimap';
import { PlayerModal } from '../components/PlayerModal';
import { TeamLogo } from '../components/TeamLogo';
import { Timeline } from '../components/Timeline';
import { Card, Empty, ErrorBox, InfoTip, Loading, PageHeader, Segmented } from '../components/ui';

export default function AfterMatch() {
  const index = useIndex();
  const [params, set] = useParamSetter();
  const matchId = params.get('match') ?? index.matches[0]?.id;
  const half = (Number(params.get('half') ?? 0) as 0 | 1 | 2 | 3) || 0;
  const info = index.matches.find((m) => m.id === matchId) ?? index.matches[0];
  const { data, error, loading, retry } = useJson<MatchFile>(info ? `matches/${info.id}.json` : null);
  const forcedEmpty = useForcedEmpty();
  const costOn = useCostEnabled(index);
  const [playerId, setPlayerId] = useState<string | null>(null);

  const visible = useMemo(() => (data ? data.rounds.filter((r) => half === 0 || r.half === half) : []), [data, half]);
  const requested = Number(params.get('round') ?? 0);
  const round = visible.find((r) => r.n === requested) ?? visible[0];
  const findings = useMemo(() => (data ? buildFindings(data) : []), [data]);
  const map = index.maps.find((m) => m.id === info?.mapId) ?? index.maps[0];
  const opp = index.opponents.find((o) => o.id === info?.opponentId);

  const charts = useMemo(() => {
    if (!data) return null;
    let h = 0;
    let a = 0;
    const home = [{ x: 0, y: 0 }];
    const away = [{ x: 0, y: 0 }];
    for (const r of data.rounds) {
      r.winner === 'home' ? h++ : a++;
      home.push({ x: r.n, y: h });
      away.push({ x: r.n, y: a });
    }
    const hasOT = data.rounds.some((r) => r.half === 3);
    const players = data.players.filter((p) => p.team === 'home');
    const flagRows = players.map((p) => {
      const cells = data.timeline[p.id] ?? [];
      const byHalf = [1, 2, 3].map((hf) => cells.filter((c) => c.flag && data.rounds.find((r) => r.n === c.round)?.half === hf).length);
      return { label: `${p.name} (${p.agent})`, values: byHalf.slice(0, hasOT ? 3 : 2) };
    });
    return { home, away, flagRows, hasOT };
  }, [data]);

  if (!info) return <Empty title="No matches available" />;
  const won = info.scoreHome > info.scoreAway;

  return (
    <>
      <PageHeader
        title="After match: where we got readable"
        sub={
          <span className="inline-logo">
            <TeamLogo brand={index.homeBrand} size={22} /> {index.homeTeam} vs <TeamLogo brand={opp ?? index.homeBrand} size={22} /> {opp?.name} · {map.name} · {fmtDate(info.date)} · {won ? 'W' : 'L'} {info.scoreHome}–{info.scoreAway}
          </span>
        }
        actions={
          <label className="inline">Match{' '}
            <select aria-label="Match" value={info.id} onChange={(e) => { set({ match: e.target.value, round: undefined, half: undefined }); }}>
              {index.matches.map((m) => {
                const o = index.opponents.find((x) => x.id === m.opponentId);
                const mp = index.maps.find((x) => x.id === m.mapId);
                return <option key={m.id} value={m.id}>{m.scoreHome > m.scoreAway ? 'W' : 'L'} vs {o?.name} · {mp?.name} · {fmtDate(m.date)} · {m.scoreHome}–{m.scoreAway}</option>;
              })}
            </select>
          </label>
        }
      />
      <p className="muted small no-print">{info.note}</p>
      {loading && <Loading what="match review" />}
      {error && <ErrorBox message={error} onRetry={retry} />}
      {data && forcedEmpty && <Empty title="No review data for this match" body="This is the empty state (?state=empty)." />}
      {data && !forcedEmpty && round && (
        <>
          <Card
            title={<>Round timeline <InfoTip text="A round is flagged when a player reuses a spot they already used 3+ times that half: where they stood about 20 s in, or where their sentinel utility went." /></>}
            aside={<Segmented<'0' | '1' | '2' | '3'> value={String(half) as '0' | '1' | '2' | '3'} onChange={(v) => set({ half: v === '0' ? undefined : v })} label="Half"
              options={[{ id: '0', label: 'All rounds' }, { id: '1', label: '1st half' }, { id: '2', label: '2nd half' }, ...(charts?.hasOT ? [{ id: '3' as const, label: 'Overtime' }] : [])]} />}
          >
            <Timeline match={data} round={round.n} onSelect={(n) => set({ round: String(n) })} half={half} onPlayer={setPlayerId} />
            <p className="muted small">
              Repeating a spot is a pattern an opponent could read. It is not automatically a mistake, and this view does not say it caused a lost round. Click a player's name for their full spot history.
            </p>
          </Card>

          <div className="split">
            <Minimap match={data} map={map} round={round} />
            <div className="stack">
              <Card title="Readability summary" className="summary">
                {findings.length === 0 ? (
                  <p>No setup or standing spot was repeated in 3 or more rounds of a half in this match.</p>
                ) : (
                  <ul className="plain">
                    {findings.map((f) => (
                      <li key={`${f.player}${f.half}${f.spot}`}>
                        <button className="linkbtn wrap" onClick={() => set({ round: String(f.rounds[0]), half: undefined })}>{findingSentence(f, data!.players.find((p) => p.id === f.player)?.name ?? '')}, {f.rounds.length} of {f.of} rounds</button>
                      </li>
                    ))}
                  </ul>
                )}
                <p className="muted small">Generated from the flags in the data: counts are rounds in that half. Click one to jump to its first flagged round.</p>
              </Card>

              <Card title="Did it cost you?">
                {costOn ? (
                  <>
                    <p className="demo-chip">PLACEHOLDER NUMBERS: shown because the cost test flag is on</p>
                    <table className="table compact">
                      <thead><tr><th>Player</th><th className="num">Flagged rounds</th><th className="num">First death (flagged / other)</th><th className="num">Round win (flagged / other)</th></tr></thead>
                      <tbody>
                        {data.cost.map((c) => (
                          <tr key={c.player}>
                            <td>{data.players.find((p) => p.id === c.player)?.name}</td>
                            <td className="num">{c.flaggedRounds}</td>
                            <td className="num">{pct(c.firstDeathFlagged)} / {pct(c.firstDeathOther)}</td>
                            <td className="num">{pct(c.roundWinFlagged)} / {pct(c.roundWinOther)}</td>
                          </tr>
                        ))}
                        {data.cost.length === 0 && <tr><td colSpan={4} className="muted">No flagged players in this match.</td></tr>}
                      </tbody>
                    </table>
                  </>
                ) : (
                  <p className="muted">{index.features.costTest.note}</p>
                )}
              </Card>
            </div>
          </div>

          {charts && (
            <Card title="Match charts">
              <div className="charts2">
                <LineChart
                  title="Rounds won as the match went on"
                  xMax={data.rounds.length} yMax={Math.max(...charts.home.map((p) => p.y), ...charts.away.map((p) => p.y), 13)}
                  xLabel="Round" yLabel="Rounds won"
                  series={[{ name: index.homeTeam, color: '#2a6fdb', points: charts.home }, { name: opp?.name ?? 'Opponent', color: '#d9772b', points: charts.away }]}
                />
                <GroupedBars
                  title="Flagged rounds per player"
                  orientation="vertical"
                  rows={charts.flagRows}
                  series={[{ name: '1st half', color: '#0f6b66' }, { name: '2nd half', color: '#7a3fb5' }, ...(charts.hasOT ? [{ name: 'Overtime', color: '#d9772b' }] : [])]}
                  max={Math.max(4, ...charts.flagRows.flatMap((r) => r.values))}
                  integer
                  format={(v) => String(Math.round(v))}
                />
              </div>
            </Card>
          )}
          <PlayerModal match={data} playerId={playerId} onClose={() => setPlayerId(null)} onJump={(n) => set({ round: String(n), half: undefined })} />
        </>
      )}
    </>
  );
}
