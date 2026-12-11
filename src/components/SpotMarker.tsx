import type { Label } from '../types';
import { LABELS } from '../lib/format';

interface Props {
  x: number;
  y: number;
  label: Label;
  name: string;
  rounds: number;
  zoom: number;
  selected?: boolean;
  onSelect?: () => void;
}

/** Shape encodes the label (diamond = habit, disc = standard, dashed ring = too few) so it reads without colour. */
export function SpotMarker({ x, y, label, name, rounds, zoom, selected, onSelect }: Props) {
  const r = 15 / zoom;
  const cx = x * 1000;
  const cy = y * 1000;
  const interactive = !!onSelect;
  return (
    <g
      transform={`translate(${cx} ${cy})`}
      className={`spot spot-${label} ${selected ? 'sel' : ''}`}
      tabIndex={interactive ? 0 : undefined}
      role={interactive ? 'button' : undefined}
      aria-label={`${name}: ${LABELS[label].text}, ${rounds} rounds`}
      aria-pressed={interactive ? !!selected : undefined}
      onClick={onSelect}
      onKeyDown={(e) => {
        if (onSelect && (e.key === 'Enter' || e.key === ' ')) {
          e.preventDefault();
          onSelect();
        }
      }}
    >
      <title>{`${name} · ${LABELS[label].text} · ${rounds} rounds`}</title>
      {selected && <circle r={r * 1.9} className="spot-ring" strokeWidth={3 / zoom} />}
      {label === 'habit' && <polygon points={`0,${-r * 1.15} ${r * 1.15},0 0,${r * 1.15} ${-r * 1.15},0`} className="shape" strokeWidth={2.5 / zoom} />}
      {label === 'standard' && <circle r={r * 0.85} className="shape" strokeWidth={2.5 / zoom} />}
      {label === 'too_few' && <circle r={r * 0.85} className="shape" strokeWidth={2.5 / zoom} strokeDasharray={`${4 / zoom} ${3 / zoom}`} />}
    </g>
  );
}
