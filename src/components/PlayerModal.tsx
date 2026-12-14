import type { MatchFile } from '../types';
import { buildFindings, findingSentence } from '../lib/summary';
import { GroupedBars } from './Charts';
import { Modal } from './Modal';

export function PlayerModal({ match, playerId, onClose, onJump }: { match: MatchFile; playerId: string | null; onClose: () => void; onJump: (round: number) => void }) {
  const player = match.players.find((p) => p.id === playerId);
  if (!player || !playerId) return <Modal open={false} onClose={onClose} title="Player">{null}</Modal>;
  const spotName = new Map(match.spots.map((s) => [s.id, s.name]));
  const halfOf = new Map(match.rounds.map((r) => [r.n, r.half]));
  const cells = match.timeline[playerId] ?? [];
  const uses = new Map<string, [number, number, number]>();
  for (const c of cells) {
    if (!c.spot) continue;
    const row = uses.get(c.spot) ?? [0, 0, 0];
    row[(halfOf.get(c.round) ?? 1) - 1]++;
    uses.set(c.spot, row);
  }
  const findings = buildFindings(match).filter((f) => f.player === playerId);
  const hasOT = match.rounds.some((r) => r.half === 3);
  const series = [{ name: '1st half', color: '#0f6b66' }, { name: '2nd half', color: '#7a3fb5' }, ...(hasOT ? [{ name: 'Overtime', color: '#d9772b' }] : [])];
  const rows = [...uses.entries()].sort((a, b) => b[1].reduce((x, y) => x + y) - a[1].reduce((x, y) => x + y)).map(([id, u]) => ({ label: spotName.get(id) ?? id, values: u.slice(0, series.length) }));
  const kind = cells[0]?.spotType === 'utility' ? 'sentinel utility spot' : 'standing spot (20 s in)';
  return (
    <Modal open onClose={onClose} title={`${player.name} · ${player.agent}`} wide>
      <p className="muted small">Where this player's {kind} was, round by round. A round is flagged when the same spot was already used 3+ times that half.</p>
      <GroupedBars title="Uses of each spot, by half (rounds)" rows={rows} series={series} max={Math.max(4, ...rows.flatMap((r) => r.values))} integer format={(v) => String(Math.round(v))} />
      <h3>Flagged patterns</h3>
      {findings.length === 0 ? <p>No spot was used in 3 or more rounds of a half. Nothing flagged for {player.name}.</p> : (
        <ul className="plain">
          {findings.map((f) => (
            <li key={`${f.half}${f.spot}`}>
              {findingSentence(f, player.name)} in {f.rounds.length} of {f.of} rounds of half {f.half}. <button className="linkbtn" onClick={() => { onJump(f.rounds[0]); onClose(); }}>Jump to round {f.rounds[0]}</button>
            </li>
          ))}
        </ul>
      )}
    </Modal>
  );
}
