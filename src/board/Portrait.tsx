import './board.css';
import { useState } from 'react';
import { agentIcon } from '../lib/maps-data';

/** Agent portrait in a ring of the team's colour; the player's initials if the image fails to load. */
export function Portrait({ agent, name, team, size = 30 }: { agent: string; name: string; team: 'home' | 'away'; size?: number }) {
  const [failed, setFailed] = useState(false);
  const src = agentIcon(agent);
  const initials = name.replace(/[^A-Za-z0-9]/g, '').slice(0, 2).toUpperCase() || '?';
  return (
    <span className={`portrait ${team}`} style={{ width: size, height: size }} title={`${name} (${agent})`}>
      {src && !failed ? <img src={src} alt={`${name}, ${agent}`} onError={() => setFailed(true)} draggable={false} /> : <span className="initials" aria-label={`${name}, ${agent}`}>{initials}</span>}
    </span>
  );
}
