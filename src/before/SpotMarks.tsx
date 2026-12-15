import './before.css';
import type { FilteredSpot } from '../lib/filters';
import { LABELS } from '../lib/format';

export type Layer = 'them' | 'league' | 'both';

/**
 * The opponent's spots on the map (design doc §7.2): a diamond per spot, filled yellow with its round count for
 * Their habit, hollow for Standard, dashed for Too few rounds. The league layer draws its share at each spot as a faint disc.
 */
export function SpotMarks({ spots, selectedId, onSelect, layer }: { spots: FilteredSpot[]; selectedId: string | null; onSelect(id: string): void; layer: Layer }) {
  return (
    <>
      {layer !== 'them' && spots.map(({ spot, leagueShare }) => {
        const d = Math.max(8, 64 * Math.sqrt(leagueShare));
        return <span key={`l-${spot.id}`} className="disc" aria-hidden="true" style={{ left: `${spot.x * 100}%`, top: `${spot.y * 100}%`, width: d, height: d }} />;
      })}
      {layer !== 'league' && spots.map(({ spot, rounds }) => (
        <button key={spot.id} type="button" className={`mk ${spot.label}${spot.id === selectedId ? ' sel' : ''}`} style={{ left: `${spot.x * 100}%`, top: `${spot.y * 100}%` }}
          aria-pressed={spot.id === selectedId} aria-label={`${spot.name}, ${LABELS[spot.label].text}, ${rounds} rounds`} onClick={() => onSelect(spot.id)}>
          <span>{spot.label === 'habit' ? rounds : ''}</span>
        </button>
      ))}
    </>
  );
}
