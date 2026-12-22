import { useLayoutEffect, useRef } from 'react';
import { useLocation, useNavigationType } from 'react-router-dom';
import { pending, setTravel } from './entrance';

export type Direction = 'forward' | 'back' | 'depth';

/** Which way a page change goes along the tabs: right is forward, left is back; pages outside the tabs go in depth. */
export function direction(from: string, to: string, tabs: string[]): Direction {
  const a = tabs.indexOf(from), b = tabs.indexOf(to);
  if (a < 0 || b < 0 || a === b) return 'depth';
  return b > a ? 'forward' : 'back';
}

const EASE = 'cubic-bezier(0.23, 1, 0.32, 1)'; // --ease

/** Page changes: the new page slides in from the side you moved towards along the tabs (report and use cases rise in),
    and the tab underline glides from the old tab to the new one. Both start the moment React has drawn the new page:
    nothing waits for it (the old view transition froze the previous page until the next had drawn, and dropped clicks).
    Every change moves focus to <main>, so a screen reader starts on the new page; a link click starts at the top. */
export function usePageTransitions(tabs: string[]) {
  const { pathname, hash } = useLocation();
  const navType = useNavigationType();
  const last = useRef<string | null>(null);
  // the new page's entrance runs before this hook's effect (children first), so record the direction while drawing
  if (last.current !== null && last.current !== pathname) setTravel(direction(last.current, pathname, tabs));

  useLayoutEffect(() => {
    const from = last.current;
    last.current = pathname;
    if (from === null || from === pathname) return;
    if (navType !== 'POP' && !hash) window.scrollTo(0, 0);
    const main = document.getElementById('main');
    main?.focus({ preventScroll: true });
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    const dir = direction(from, pathname, tabs);
    const start = dir === 'forward' ? 'translateX(24px)' : dir === 'back' ? 'translateX(-24px)' : 'translateY(12px)';
    // a page's first visit plays its own entrance instead (lib/entrance.ts): one entrance per page, never two stacked
    if (main && !pending(pathname)) {
      main.style.overflowX = 'clip'; // the 24 px slide must not widen the page for its 260 ms (phones pan sideways)
      const a = main.animate([{ opacity: 0, transform: start }, { opacity: 1, transform: 'none' }], { duration: 260, easing: EASE });
      a.finished.finally(() => { main.style.overflowX = ''; });
    }

    // underline: start it where the old tab is (FLIP), then let it settle under the new one
    const links = document.querySelectorAll<HTMLElement>('.topbar .tabs a.nav');
    const old = links[tabs.indexOf(from)], now = links[tabs.indexOf(pathname)];
    const line = now?.querySelector<HTMLElement>('.tab-line');
    if (dir === 'depth' || !old || !line) return;
    const a = old.getBoundingClientRect(), b = now.getBoundingClientRect();
    line.animate(
      [{ transformOrigin: 'left', transform: `translateX(${a.left - b.left}px) scaleX(${a.width / b.width})` }, { transformOrigin: 'left', transform: 'none' }],
      { duration: 260, easing: EASE }, // the slide's length: page and underline move as one
    );
  }, [pathname, hash, navType, tabs]);
}
