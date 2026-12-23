import { useEffect, useState } from 'react';
import { NavLink, Outlet, useLocation, useSearchParams } from 'react-router-dom';
import { prefetchJson, setDataMode, useIndex } from '../lib/data';
import { fmtDate } from '../lib/format';
import { effectiveMap, lastMatch } from '../lib/maps';
import { HelpModal } from './Help';
import { TeamLogo } from './TeamLogo';
import { usePageTransitions } from '../lib/pageTransition';

// Main pages (design doc §7); the print report and the QA demo guide live in the footer.
const NAV = [
  { to: '/', label: 'Home', end: true },
  { to: '/before', label: 'Before the match' },
  { to: '/after', label: 'After the match' },
  { to: '/methodology', label: 'Method' },
];
const TABS = NAV.map((n) => n.to); // pages slide in this order (lib/pageTransition.ts)
const CARRY = ['opp', 'map', 'state'];
/** Team-only tools (state switcher, data switch, QA guide link) show after visiting any page with ?dev=1, for the
    rest of the tab's session; ?dev=0 hides them again. Judges and coaches never see them. */
function useDevTools(flag: string | null) {
  useEffect(() => { // storage is written after drawing, not during it
    if (flag === '1') sessionStorage.setItem('coldread-dev', '1');
    if (flag === '0') sessionStorage.removeItem('coldread-dev');
  }, [flag]);
  return flag === '1' || (flag !== '0' && sessionStorage.getItem('coldread-dev') === '1');
}

const FOOTER_PAGES = [{ to: '/report', label: 'Scouting report' }, { to: '/demo', label: 'Demo guide' }];

/** Tab title per page (WCAG 2.4.2): "After the match · Cold Read"; Home is just "Cold Read". */
export function pageTitle(pathname: string) {
  const page = [...NAV, ...FOOTER_PAGES].find((n) => n.to !== '/' && pathname.startsWith(n.to));
  return page ? `${page.label} · Cold Read` : 'Cold Read';
}

export function Layout() {
  const index = useIndex();
  const { pathname } = useLocation();
  const [params, setParams] = useSearchParams();
  const [help, setHelp] = useState(false);
  usePageTransitions(TABS);
  const dev = useDevTools(params.get('dev'));
  const carry = new URLSearchParams();
  for (const k of CARRY) if (params.get(k)) carry.set(k, params.get(k)!);
  const q = carry.toString() ? `?${carry}` : '';
  useEffect(() => { document.title = pageTitle(pathname); }, [pathname]);

  const patch = (p: Record<string, string | undefined>) =>
    setParams((prev) => {
      const n = new URLSearchParams(prev);
      for (const [k, v] of Object.entries(p)) (v === undefined || v === '' ? n.delete(k) : n.set(k, v));
      return n;
    }, { replace: true });

  const onScout = pathname.startsWith('/before') || pathname.startsWith('/report');
  const onAfter = pathname.startsWith('/after');
  const opp = (index.opponents.find((o) => o.id === params.get('opp')) ?? index.opponents[0]).id; // as BeforeMatch resolves it
  const mapId = effectiveMap(index, opp, params.get('map') === 'all' && pathname.startsWith('/report') ? 'all' : params.get('map'));
  const matchId = (index.matches.find((m) => m.id === params.get('match')) ?? index.matches[0])?.id;

  // The data file each tab opens with, fetched early so a tab opens with its data already here
  const scoutMap = effectiveMap(index, opp, params.get('map') === 'all' ? null : params.get('map'));
  const filesFor = (to: string): string[] =>
    to === '/' ? [`matches/${lastMatch(index)?.id}.json`]
      : to === '/before' ? [`scouting/${opp}_${scoutMap}.json`]
      : to === '/after' ? [`matches/${matchId}.json`]
      : to === '/methodology' ? ['methodology.json', 'trackrecord.json'] : [];
  const prefetch = (to: string) => filesFor(to).forEach(prefetchJson);
  const tabFiles = NAV.flatMap((n) => filesFor(n.to)).join('|');
  useEffect(() => { // once the page on screen is idle, fetch the other tabs' files at low priority (a few hundred KB)
    const files = tabFiles.split('|');
    const run = () => files.forEach(prefetchJson);
    const idle = typeof requestIdleCallback === 'function'; // not in older Safari
    const id = idle ? requestIdleCallback(run, { timeout: 3000 }) : setTimeout(run, 1500);
    return () => (idle ? cancelIdleCallback(id as number) : clearTimeout(id));
  }, [tabFiles]);

  const source = index.demo
    ? 'Demo data: every team, player and number here is fabricated for this prototype.'
    : `GRID data (local only): ${index.source?.scope ?? 'VCT Americas 2025'}, ${index.source?.series ?? ''} series, ${index.source?.rounds?.toLocaleString() ?? ''} rounds. Derived on this machine, not for redistribution.`;

  return (
    <div className="shell">
      <a className="skip" href="#main">Skip to content</a>
      <header className="topbar no-print">
        <NavLink to="/" className="mark cond" aria-label="Cold Read, home">
          <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true"><path d="M1 1h12l4 4v12H1z" fill="none" stroke="currentColor" strokeWidth="2" /><circle cx="9" cy="9" r="3" fill="var(--read)" /></svg>
          Cold Read
        </NavLink>
        <nav aria-label="Main" className="tabs">
          {NAV.map((n) => (
            <NavLink key={n.to} to={{ pathname: n.to, search: n.to === '/' ? '' : q }} end={n.end} className={({ isActive }) => (isActive ? 'nav active' : 'nav')} onPointerEnter={() => prefetch(n.to)} onFocus={() => prefetch(n.to)}>
              {({ isActive }) => <>{n.label}{isActive && <span className="tab-line" aria-hidden="true" />}</>}
            </NavLink>
          ))}
        </nav>
        <div className="pickers">
          {onScout && (
            <>
              <label className="inline">Opponent{' '}
                <select aria-label="Opponent (top bar)" value={opp} onChange={(e) => patch({ opp: e.target.value, spot: undefined, player: undefined, agent: undefined, ability: undefined })}>
                  {index.opponents.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}
                </select>
              </label>
              <label className="inline">Map{' '}
                <select aria-label="Map (top bar)" value={mapId} onChange={(e) => patch({ map: e.target.value, spot: undefined })}>
                  {index.maps.map((m) => {
                    const n = index.opponents.find((o) => o.id === opp)?.gamesOnMap[m.id] ?? 0;
                    return <option key={m.id} value={m.id} disabled={n === 0}>{m.name} ({n === 0 ? 'no games' : n})</option>;
                  })}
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
                  return <option key={m.id} value={m.id}>{m.scoreHome > m.scoreAway ? 'W' : 'L'} {m.scoreHome}–{m.scoreAway} vs {o?.name} · {index.maps.find((x) => x.id === m.mapId)?.name ?? m.mapId} · {fmtDate(m.date)}</option>; // map + score: maps of one series share a date
                })}
              </select>
            </label>
          )}
        </div>
        <span className="source" title={source}>{index.demo ? 'Demo data' : <>GRID data<span className="src-more">, local only</span></>}</span>
        <button className="btn" onClick={() => setHelp(true)}>Help</button>
        {dev && <details className="demo-menu">
          <summary>{index.demo ? 'Demo states' : 'View states'}</summary>
          <div className="menu">
            <button onClick={() => setDataMode(index.demo ? 'local' : 'demo')}>{index.demo ? 'Switch to local GRID data' : 'Switch to fabricated demo data'}</button>
            <button onClick={() => patch({ state: undefined })}>Normal</button>
            <button onClick={() => patch({ state: 'loading' })}>Loading</button>
            <button onClick={() => patch({ state: 'error' })}>Error</button>
            <button onClick={() => patch({ state: 'empty' })}>Empty</button>
          </div>
        </details>}
      </header>
      <p className="sr-only" role="note">{source}</p>
      <main id="main" tabIndex={-1}>
        <Outlet />
      </main>
      <footer className="statusbar no-print">
        <span className="inline-logo"><TeamLogo brand={index.homeBrand} size={18} /> {index.homeTeam}</span>
        <NavLink to={{ pathname: '/report', search: q }}>Scouting report</NavLink>
        {dev && <NavLink to={{ pathname: '/demo', search: q }}>{index.demo ? 'Demo guide' : 'Use cases'}</NavLink>}
        <span>Prep and review only, not for use during a match</span>
        {/* Riot's own wording (developer.riotgames.com/policies/general) */}
        <p className="legal">Cold Read isn't endorsed by Riot Games and doesn't reflect the views or opinions of Riot Games or anyone officially involved in producing or managing Riot Games properties. Riot Games, and all associated properties are trademarks or registered trademarks of Riot Games, Inc.</p>
      </footer>
      <HelpModal path={pathname} open={help} onClose={() => setHelp(false)} />
    </div>
  );
}
