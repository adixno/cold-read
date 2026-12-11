import { useState } from 'react';
import { NavLink, Outlet, useLocation, useSearchParams } from 'react-router-dom';
import { dataMode, setDataMode, useIndex } from '../lib/data';
import { fmtDate } from '../lib/format';
import { effectiveMap } from '../lib/maps';
import { HelpModal } from './Help';
import { TeamLogo } from './TeamLogo';

const NAV_BASE = [
  { to: '/', label: 'Home', end: true },
  { to: '/before', label: 'Before match' },
  { to: '/after', label: 'After match' },
  { to: '/report', label: 'Scouting report' },
  { to: '/methodology', label: 'Methodology' },
  { to: '/track-record', label: 'Track record' },
  { to: '/demo', label: 'Demo guide' },
];
const CARRY = ['opp', 'map', 'state', 'cost'];

export function Layout() {
  const index = useIndex();
  const NAV = NAV_BASE.map((n) => (n.to === '/demo' && !index.demo ? { ...n, label: 'Use cases' } : n));
  const { search, pathname } = useLocation();
  const [params, setParams] = useSearchParams();
  const [help, setHelp] = useState(false);
  const carry = new URLSearchParams();
  for (const k of CARRY) if (params.get(k)) carry.set(k, params.get(k)!);
  const q = carry.toString() ? `?${carry}` : '';
  void search;

  const patch = (p: Record<string, string | undefined>) =>
    setParams((prev) => {
      const n = new URLSearchParams(prev);
      for (const [k, v] of Object.entries(p)) (v === undefined || v === '' ? n.delete(k) : n.set(k, v));
      return n;
    }, { replace: true });

  const onScout = pathname.startsWith('/before') || pathname.startsWith('/report');
  const onAfter = pathname.startsWith('/after');
  const opp = params.get('opp') ?? index.opponents[0].id;
  const mapId = effectiveMap(index, opp, params.get('map') === 'all' && pathname.startsWith('/report') ? 'all' : params.get('map'));
  const matchId = params.get('match') ?? index.matches[0]?.id;

  return (
    <div className="shell">
      <a className="skip" href="#main">Skip to content</a>
      <header className="hud no-print">
        <div className="brand"><span className="logo" aria-hidden="true">✦</span> COLD READ</div>
        <nav aria-label="Main" className="tabs">
          {NAV.map((n) => (
            <NavLink key={n.to} to={{ pathname: n.to, search: n.to === '/' ? '' : q }} end={n.end} className={({ isActive }) => (isActive ? 'nav active' : 'nav')}>
              {n.label}
            </NavLink>
          ))}
        </nav>
        <div className="topright">
          <button className="btn small-btn" onClick={() => setHelp(true)}><span className="keycap" aria-hidden="true">?</span> Help</button>
          <details className="demo-menu">
            <summary>{index.demo ? 'Demo states' : 'View states'}</summary>
            <div className="menu">
              <button onClick={() => setDataMode(index.demo ? 'local' : 'demo')}>{index.demo ? 'Switch to local GRID data' : 'Switch to fabricated demo data'}</button>
              <button onClick={() => patch({ state: undefined })}>Normal</button>
              <button onClick={() => patch({ state: 'loading' })}>Loading</button>
              <button onClick={() => patch({ state: 'error' })}>Error</button>
              <button onClick={() => patch({ state: 'empty' })}>Empty</button>
              <button onClick={() => patch({ cost: params.get('cost') === '1' ? undefined : '1' })}>{params.get('cost') === '1' ? 'Hide' : 'Show'} cost column (After match)</button>
            </div>
          </details>
        </div>
      </header>
      <div className="main-col">
        <div className="demo-banner no-print" role="note">
          {index.demo
            ? 'DEMO DATA: every team, player and number here is fabricated for this prototype (except figures quoted from the project plan, marked as pending verification).'
            : `GRID DATA (local only): ${index.source?.scope ?? 'VCT Americas 2025'} · ${index.source?.series ?? ''} series · ${index.source?.rounds?.toLocaleString() ?? ''} rounds. Derived on this machine, not for redistribution. Casts are positions where abilities were used, not where they landed.`}
        </div>
        <header className="topbar no-print">
          <div className="topsel">
            <span className="crumb">{NAV.find((n) => (n.end ? pathname === n.to : pathname.startsWith(n.to)))?.label ?? 'Cold Read'}</span>
            {onScout && (
              <>
                <label className="inline">Opponent{' '}
                  <select aria-label="Opponent (top bar)" value={opp} onChange={(e) => patch({ opp: e.target.value, spot: undefined, player: undefined, agent: undefined, ability: undefined })}>
                    {index.opponents.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}
                  </select>
                </label>
                <label className="inline">Map{' '}
                  <select aria-label="Map (top bar)" value={mapId} onChange={(e) => patch({ map: e.target.value, spot: undefined })}>
                    {index.maps.filter((m) => (index.opponents.find((o) => o.id === opp)?.gamesOnMap[m.id] ?? 0) > 0).map((m) => <option key={m.id} value={m.id}>{m.name} ({index.opponents.find((o) => o.id === opp)?.gamesOnMap[m.id]})</option>)}
                    {pathname.startsWith('/report') && <option value="all">All maps</option>}
                  </select>
                </label>
              </>
            )}
            {onAfter && (
              <label className="inline">Match{' '}
                <select aria-label="Match (top bar)" value={matchId} onChange={(e) => patch({ match: e.target.value, round: undefined, half: undefined })}>
                  {index.matches.map((m) => {
                    const o = index.opponents.find((x) => x.id === m.opponentId);
                    return <option key={m.id} value={m.id}>{m.scoreHome > m.scoreAway ? 'W' : 'L'} vs {o?.name} · {fmtDate(m.date)}</option>;
                  })}
                </select>
              </label>
            )}
          </div>
        </header>
        <main id="main" tabIndex={-1}>
          <Outlet />
        </main>
        <footer className="statusbar no-print">
          <span className="inline-logo"><TeamLogo brand={index.homeBrand} size={18} /> {index.homeTeam}</span>
          <span>Prep and review only</span>
          <span>Not for use during a match</span>
          <span>{index.demo ? 'Demo data · fabricated' : `GRID data · ${dataMode()} only`}</span>
        </footer>
      </div>
      <HelpModal path={pathname} open={help} onClose={() => setHelp(false)} />
    </div>
  );
}
