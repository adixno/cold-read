import { useLayoutEffect, useRef, type MouseEvent } from 'react';
import { useLocation, useNavigate, useNavigationType } from 'react-router-dom';

const LOADING = '.skeleton, .sk, .state[role="status"]';

/** True once <main> shows a new page (not `old`) with no skeleton or loading line, and any board has drawn its map. */
export function pageDrawn(main: Element | null, old: Element | null) {
  const page = main?.firstElementChild;
  if (!main || !page || page === old || main.querySelector(LOADING)) return false;
  const board = main.querySelector('.board');
  return !board || !!board.querySelector('.board-map .mapcanvas');
}

/** Wait (at most 1.5 s) for the new page to be drawn, so it fades in whole rather than as a skeleton.
    Watches the DOM, not animation frames: the browser runs no frames while a view transition waits for its update. */
function pageReady(old: Element | null) {
  const main = document.getElementById('main');
  return new Promise<void>((done) => {
    if (pageDrawn(main, old)) return done();
    const finish = () => { obs.disconnect(); clearTimeout(timer); done(); };
    const obs = new MutationObserver(() => { if (pageDrawn(main, old)) finish(); });
    const timer = setTimeout(finish, 1500);
    obs.observe(document.body, { childList: true, subtree: true });
  });
}

export type Direction = 'forward' | 'back' | 'depth';

/** Which way a page change goes along the tabs: right is forward, left is back; pages outside the tabs go in depth. */
export function direction(from: string, to: string, tabs: string[]): Direction {
  const a = tabs.indexOf(from), b = tabs.indexOf(to);
  if (a < 0 || b < 0 || a === b) return 'depth';
  return b > a ? 'forward' : 'back';
}

/** In-app path ("/before?x=1") for a link, or null when the click should be left to the browser or React Router. */
export function pagePath(href: string, here: string, base: string) {
  const url = new URL(href, here);
  const cur = new URL(here);
  if (url.origin !== cur.origin || url.pathname === cur.pathname) return null; // other site, or same page (filters, #section)
  if (!url.pathname.startsWith(base) && `${url.pathname}/` !== base) return null;
  return `/${url.pathname.slice(base.length)}${url.search}${url.hash}`;
}

let seq = 0;

/** Page changes (pages.css): the page slides the way you move along the tabs (right = forward, new page enters from the
    right), the tab underline glides to the new tab, the rest of the topbar holds still. Pages outside the tabs
    (report, use cases) fade in rising. Link clicks use a view transition; Back/Forward can't be caught before React
    draws, so there the new page only enters, from the same side. */
export function usePageTransitions(tabs: string[]) {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const navType = useNavigationType();
  const last = useRef<string | null>(null);

  useLayoutEffect(() => {
    const from = last.current;
    last.current = pathname;
    if (from === null || from === pathname || navType !== 'POP') return;
    const dir = direction(from, pathname, tabs);
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const start = still ? 'none' : dir === 'forward' ? 'translateX(32px)' : dir === 'back' ? 'translateX(-32px)' : 'translateY(12px)';
    document.getElementById('main')?.animate(
      [{ opacity: 0, transform: start }, { opacity: 1, transform: 'none' }],
      { duration: 300, easing: 'cubic-bezier(0.23, 1, 0.32, 1)' }, // --ease
    );
  }, [pathname, navType, tabs]);

  return (e: MouseEvent) => {
    const a = (e.target as Element).closest?.('a[href]') as HTMLAnchorElement | null;
    if (!a || !document.startViewTransition || e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    if ((a.target && a.target !== '_self') || a.hasAttribute('download')) return;
    const to = pagePath(a.href, location.href, import.meta.env.BASE_URL);
    if (!to) return;
    e.preventDefault(); // React Router's Link skips its own navigation when this is set
    const old = document.getElementById('main')?.firstElementChild ?? null;
    const root = document.documentElement;
    const id = ++seq;
    root.dataset.nav = direction(location.pathname.slice(import.meta.env.BASE_URL.length - 1) || '/', new URL(to, location.origin).pathname, tabs);
    const vt = document.startViewTransition(async () => {
      navigate(to);
      if (!new URL(to, location.origin).hash) window.scrollTo(0, 0); // a new page starts at its top
      await pageReady(old);
    });
    vt.finished.finally(() => { if (seq === id) delete root.dataset.nav; }); // a newer click keeps its own direction
  };
}
