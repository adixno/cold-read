import { useState } from 'react';
import type { MapInfo, OpponentInfo } from '../types';
import { MapSchematic } from './MapSchematic';
import { TeamLogo } from './TeamLogo';

export function OpponentPicker({ opponents, value, onChange }: { opponents: OpponentInfo[]; value: string; onChange: (id: string) => void }) {
  const [q, setQ] = useState('');
  const shown = opponents.filter((o) => `${o.name} ${o.tag}`.toLowerCase().includes(q.toLowerCase()));
  return (
    <div className="picker">
      <label className="lbl" htmlFor="opp-search">Opponent</label>
      <input id="opp-search" type="search" placeholder="Search opponents…" value={q} onChange={(e) => setQ(e.target.value)} />
      <ul className="optlist" role="listbox" aria-label="Opponents">
        {shown.map((o) => (
          <li key={o.id} role="option" aria-selected={o.id === value}>
            <button className={o.id === value ? 'opt active' : 'opt'} onClick={() => onChange(o.id)}>
              <TeamLogo brand={o} size={24} title={`${o.name} crest`} /> <span>{o.name}</span> <span className="tag">{o.tag}</span>
              {o.id === value && <span className="sr-only"> (selected)</span>}
            </button>
          </li>
        ))}
        {shown.length === 0 && <li className="muted small">No opponents match “{q}”.</li>}
      </ul>
    </div>
  );
}

export function MapPicker({ maps, value, onChange, allowAll, games }: { maps: MapInfo[]; value: string; onChange: (id: string) => void; allowAll?: boolean; games?: Record<string, number> }) {
  return (
    <div className="picker">
      <span className="lbl" id="map-lbl">Map</span>
      <div className="mapcards" role="group" aria-labelledby="map-lbl">
        {maps.map((m) => (
          <button key={m.id} className={m.id === value ? 'mapcard active' : 'mapcard'} aria-pressed={m.id === value} disabled={games ? !(games[m.id] > 0) : false} onClick={() => onChange(m.id)}
            title={games ? `${games[m.id] ?? 0} earlier ${games[m.id] === 1 ? 'game' : 'games'} on ${m.name}` : undefined}>
            <span className="thumb"><MapSchematic id={m.id} name={m.name} sites={m.sites} image={m.image} /></span>
            <span>{m.name}{games && <span className="muted small"> · {games[m.id] ?? 0}</span>}</span>
          </button>
        ))}
        {allowAll && (
          <button className={value === 'all' ? 'mapcard active' : 'mapcard'} aria-pressed={value === 'all'} onClick={() => onChange('all')}>
            <span className="thumb all">All</span>
            <span>All maps</span>
          </button>
        )}
      </div>
    </div>
  );
}
