import { describe, expect, it } from 'vitest';
import type { OperatorHold } from '../src/types';
import { holders, holdSentence, holdTable } from '../src/lib/operator';

const h = (r: number, player: string, time: OperatorHold['time'], spot: string): OperatorHold => ({ g: 1, r, side: 'defence', player, time, x: 0.5, y: 0.5, spot });

describe('Operator places', () => {
  const holds = [h(1, 'Ash', 't0_20', 'A Long'), h(1, 'Ash', 't20_40', 'A Site'), h(2, 'Ash', 't0_20', 'A Long'), h(3, 'Ash', 't0_20', 'B Main'), h(4, 'Bo', 't0_20', 'C Long')];

  it('counts rounds, not rows, per player', () => {
    expect(holders(holds)).toEqual([{ player: 'Ash', rounds: 3 }, { player: 'Bo', rounds: 1 }]);
  });
  it('counts each callout against the rounds the player was seen in that window', () => {
    const t = holdTable(holds)!;
    expect(t.player).toBe('Ash');
    expect(t.totals).toEqual({ t0_20: 3, t20_40: 1, t40p: 0 });
    expect(t.spots[0]).toEqual({ spot: 'A Long', n: { t0_20: 2, t20_40: 0, t40p: 0 } });
  });
  it('says when there are too few rounds, and nothing when there are none', () => {
    expect(holdSentence(holdTable(holds), 't0_20', 'on defence')).toBe('Ash held it at A Long in 2 of 3 rounds on defence in the first 20 seconds. Too few rounds to call it a tendency.');
    expect(holdSentence(holdTable(holds), 't40p', 'on defence')).toBeNull();
    expect(holdTable([])).toBeNull();
    const many = Array.from({ length: 8 }, (_, i) => h(i + 1, 'Ash', 't0_20', 'A Long'));
    expect(holdSentence(holdTable(many), 't0_20', 'on defence')).toBe('Ash held it at A Long in 8 of 8 rounds on defence in the first 20 seconds.');
  });
});
