import './before.css';
import type { FilteredSpot } from '../lib/filters';
import { pct } from '../lib/format';

/**
 * The opponent's spots, ranked (design doc §7.2): label mark, name and top ability, rounds, and their share against
 * the league as text and as two bars on one scale. Their bar is yellow only on Their habit rows (yellow means habit).
 */
export function SpotList({ spots, selectedId, onSelect }: { spots: FilteredSpot[]; selectedId: string | null; onSelect(id: string): void }) {
  const scale = Math.max(0.0001, ...spots.flatMap((f) => [f.share, f.leagueShare]));
  const topAbility = (f: FilteredSpot) => {
    const n = new Map<string, number>();
    for (const c of f.casts) n.set(c.ability, (n.get(c.ability) ?? 0) + 1);
    return [...n].sort((a, b) => b[1] - a[1])[0]?.[0] ?? '';
  };
  return (
    <div className="spotlist" role="list" aria-label="Spots, most telling first">
      {spots.map((f) => {
        const on = f.spot.id === selectedId;
        return (
          <div role="listitem" key={f.spot.id}>
            <button type="button" className={`row${on ? ' sel cut' : ''}`} aria-pressed={on} onClick={() => onSelect(f.spot.id)}>
              <span className={`sm mini ${f.spot.label}`} aria-hidden="true"><span>{f.spot.label === 'habit' ? f.rounds : ''}</span></span>
              <span className="nm">{f.spot.name}<small>{topAbility(f)}</small></span>
              <span className="nums"><span><b>{f.rounds}</b> rounds</span><small>{pct(f.share)} vs {pct(f.leagueShare)} league</small></span>
              <span className="bars" aria-hidden="true">
                <span className="bar them" style={{ width: `${(f.share / scale) * 100}%` }} />
                <span className="bar lg" style={{ width: `${(f.leagueShare / scale) * 100}%` }} />
              </span>
            </button>
          </div>
        );
      })}
    </div>
  );
}
