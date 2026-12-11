import { LABELS } from '../lib/format';
import type { Label } from '../types';
import { Popover } from './Popover';

function Shape({ label }: { label: Label }) {
  return (
    <svg width="20" height="20" viewBox="-12 -12 24 24" aria-hidden="true" className={`spot spot-${label}`}>
      {label === 'habit' && <polygon points="0,-10 10,0 0,10 -10,0" className="shape" strokeWidth="2" />}
      {label === 'standard' && <circle r="8" className="shape" strokeWidth="2" />}
      {label === 'too_few' && <circle r="8" className="shape" strokeWidth="2" strokeDasharray="4 3" />}
    </svg>
  );
}

export function HeatScale({ max = 50 }: { max?: number }) {
  return (
    <div className="heatscale" role="img" aria-label={`Heat scale from 0% to ${max}% or more of rounds`}>
      <div className="heatbar" />
      <div className="heatticks"><span>0%</span><span>{max / 2}%</span><span>{max}%+</span></div>
      <p className="muted small">Heat = share of the team's rounds (on this side) that used the spot. Same scale on both maps.</p>
    </div>
  );
}

/** Complete legend for the Before-match maps. */
export function BeforeLegend({ compact }: { compact?: boolean }) {
  return (
    <div className="legend-block">
      <ul className="legend">
        {(['habit', 'standard', 'too_few'] as const).map((l) => (
          <li key={l}><Shape label={l} /> <strong>{LABELS[l].text}</strong>{!compact && <span className="muted small"> · {LABELS[l].blurb}</span>}</li>
        ))}
      </ul>
      {!compact && (
        <ul className="legend small">
          <li><span className="dot-league" /> Grey dot on the league map = same spot</li>
          <li><span className="ring-sample" /> Blue ring = selected spot</li>
        </ul>
      )}
      <HeatScale />
    </div>
  );
}

export function LegendPopover() {
  return (
    <Popover label="Legend">
      <h3 style={{ marginTop: 0 }}>How to read the map</h3>
      <BeforeLegend />
      <p className="muted small">Marker shape says how sure we are, so it still reads when printed in black and white.</p>
    </Popover>
  );
}
