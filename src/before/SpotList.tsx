import './before.css';
import type { FilteredSpot } from '../lib/filters';
import { LABELS, pct } from '../lib/format';

/**
 * The opponent's spots, ranked (design doc §7.2): label mark, name and label in words, rounds, and their share against
 * the league as text and as two bars on one scale. Their bar is yellow only on Their habit rows (yellow means habit).
 */
export function SpotList({ spots, selectedId, onSelect }: { spots: FilteredSpot[]; selectedId: string | null; onSelect(id: string): void }) {
  const scale = Math.max(0.0001, ...spots.flatMap((f) => [f.share, f.leagueShare]));
  return (
    <div className="spotlist" role="list" aria-label="Spots, most telling first">
      {spots.map((f) => {
        const on = f.spot.id === selectedId;
        return (
          <div role="listitem" key={f.spot.id}>
            <button type="button" className={`row${on ? ' sel cut' : ''}`} aria-pressed={on} data-spot={f.spot.id} onClick={() => onSelect(f.spot.id)}>
              <span className={`sm mini ${f.spot.label}`} aria-hidden="true"><span>{f.spot.label === 'habit' ? f.rounds : ''}</span></span>
              <span className="nm">{f.spot.name}<small>{LABELS[f.spot.label].text}</small>{/* the name already says the ability */}</span>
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
