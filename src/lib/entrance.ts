/**
 * Each page's entrance: a one-time showcase that acts out the page's data (Home replays the last match, Before grows
 * every bar from the league share to theirs, After lights the repeated rounds, Method draws its ranges). It plays the
 * first time a page is drawn in a visit and never again, so a coach opening Before for the twentieth time waits for
 * nothing. Only transform and opacity animate (cheap on an integrated GPU). Nothing blocks a click; the first click,
 * tap, key press or focus move (screen readers, switch access) finishes every running entrance at once. Reduced
 * motion: no entrance at all.
 */
export const EASE = 'cubic-bezier(0.23, 1, 0.32, 1)'; // --ease
/** Data that grows to its value (bars, ranges): a slow start so the change is seen, never past the true value. */
export const GROW = 'cubic-bezier(0.65, 0, 0.35, 1)';

const played = new Set<string>();
let live: Animation[] = [];
const skippers = new Set<() => void>();
const reduced = () => typeof window === 'undefined' || matchMedia('(prefers-reduced-motion: reduce)').matches;

/** The pages and sections that have an entrance; other pages (report, use cases) keep the plain page slide. */
const PAGES = new Set(['/', '/before', '/after', '/methodology', 'findings', 'track']); // 'findings', 'track': Method sections, played when scrolled to

/** Will `page` play its entrance the next time it is drawn? (Read only: the page slide skips itself when it will.) */
export const pending = (page: string) => PAGES.has(page) && !played.has(page) && !reduced();

export type Play = (el: Element | null | undefined, keyframes: Keyframe[], options: KeyframeAnimationOptions) => Animation | undefined;

const make = (el: Element, keyframes: Keyframe[], options: KeyframeAnimationOptions) =>
  el.animate(keyframes, { easing: EASE, fill: 'backwards', ...options }); // holds the first frame through the delay, leaves nothing behind

function track(a: Animation) {
  live.push(a);
  a.finished.then(() => { live = live.filter((x) => x !== a); }, () => undefined);
}

/** Claims the page's entrance and returns a player for it, or null when it has played this visit (or motion is off). */
export function claim(page: string): Play | null {
  if (!pending(page)) return null;
  played.add(page);
  arm();
  const play: Play = (el, keyframes, options) => {
    if (!el) return undefined;
    const a = make(el, keyframes, options);
    track(a);
    return a;
  };
  recent = { page, play, at: performance.now() };
  return play;
}

// A page whose parts draw at different times (Home's headline now, its match once the data arrives) joins one entrance.
let recent: { page: string; play: Play; at: number } | null = null;
const JOIN_MS = 4000;
const joinable = (page: string) => !!recent && recent.page === page && performance.now() - recent.at < JOIN_MS;

/** Is `page`'s entrance still to play, or under way (claimed in the last few seconds)? */
export const active = (page: string) => pending(page) || joinable(page);

/** The player for `page`'s entrance: claims it, or joins the one claimed moments ago by another part of the page. */
export function join(page: string): Play | null {
  return claim(page) ?? (joinable(page) ? recent!.play : null);
}

/** Runs `fn` when the visitor skips the entrance (state-driven parts, such as dots landing on timers, jump to the end). */
export function onSkip(fn: () => void) {
  skippers.add(fn);
  return () => { skippers.delete(fn); };
}

function skip(e: Event) {
  // the page change itself moves focus to <main> (lib/pageTransition.ts): that is not the visitor moving on
  if (e.type === 'focusin' && (e.target === document.body || (e.target as Element)?.id === 'main')) return;
  live.forEach((a) => a.finish());
  live = [];
  recent = null; // a part of the page that arrives after a skip does not start the entrance again
  skippers.forEach((fn) => fn());
}

let armed = false;
function arm() {
  if (armed) return;
  armed = true;
  for (const type of ['pointerdown', 'touchstart', 'keydown', 'focusin']) addEventListener(type, skip, { capture: true, passive: true });
}

/**
 * A section below the fold plays its entrance the first time it is mostly in view. `build` runs now (when the section
 * is drawn) and sets every animation up paused at its first frame, so the final values never flash before the count;
 * the observer starts them. A skip before the section is seen leaves it to play when it arrives.
 */
export function whenSeen(el: Element | null, key: string, build: (play: Play, onStart: (fn: () => void) => void) => void) {
  if (!el || !pending(key)) return () => undefined;
  played.add(key);
  arm();
  const waiting: Animation[] = [];
  const starts: (() => void)[] = [];
  build((target, keyframes, options) => {
    if (!target) return undefined;
    const a = make(target, keyframes, options);
    a.pause();
    a.currentTime = 0;
    waiting.push(a);
    return a;
  }, (fn) => starts.push(fn));
  const go = () => { waiting.forEach((a) => { a.play(); track(a); }); starts.forEach((fn) => fn()); };
  const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { io.disconnect(); go(); } }, { threshold: 0.4 });
  io.observe(el);
  return () => { io.disconnect(); waiting.forEach((a) => a.finish()); };
}

/** The number in a text ("+3.2 pts", "1,850") and a formatter that writes any value back into that text. A text with
    a second number ("51% vs 15%") is not counted: halfway through it would read backwards. */
export function numberIn(text: string): { to: number; format: (v: number) => string } | null {
  const m = text.match(/^(\D*?)(\d[\d,]*(?:\.\d+)?)(\D*)$/s);
  if (!m) return null;
  const [, pre, num, post] = m;
  const decimals = num.split('.')[1]?.length ?? 0;
  const grouped = num.includes(',');
  return { to: Number(num.replace(/,/g, '')), format: (v) => `${pre}${grouped ? Math.round(v).toLocaleString('en') : v.toFixed(decimals)}${post}` };
}

/**
 * Counts a <Count> (components/Count.tsx) up from zero in step with a timer animation, so skipping the entrance also
 * finishes the count. The digits live in an aria-hidden box React never writes to, held at the final width (the
 * sentence around it never moves), updated at most 30 times a second and only when the text changes. Screen readers
 * read the real value beside it. Pass `onStart` from whenSeen when the count must wait for the section to be seen.
 */
export function countText(play: Play, run: HTMLElement | null | undefined, delay: number, duration: number, onStart?: (fn: () => void) => void) {
  const final = run?.dataset.final;
  const n = final !== undefined ? numberIn(final) : null;
  if (!run || !n) return;
  const timer = play(run, [{ opacity: 1 }, { opacity: 1 }], { delay, duration, easing: 'linear' });
  if (!timer) return;
  run.textContent = final!;
  run.style.minWidth = `${run.getBoundingClientRect().width}px`;
  let shown = n.format(0), last = -Infinity;
  run.textContent = shown;
  const end = () => { run.textContent = final!; run.style.minWidth = ''; };
  const tick = (now: number) => {
    if (timer.playState === 'finished') return end();
    if (now - last >= 33) {
      last = now;
      const t = Math.min(1, Math.max(0, ((Number(timer.currentTime) || 0) - delay) / duration));
      const next = n.format(n.to * (1 - (1 - t) ** 3)); // ease-out cubic: fast start, settles on the value
      if (next !== shown) run.textContent = shown = next;
    }
    requestAnimationFrame(tick);
  };
  timer.finished.then(end, end);
  if (onStart) onStart(() => requestAnimationFrame(tick)); else requestAnimationFrame(tick);
}

/** Delays that start at `first` and shrink by `shrink` each step down to `min`: a wave, not a metronome. */
export function wave(n: number, start: number, first: number, shrink: number, min: number): number[] {
  const out: number[] = [];
  let t = start, gap = first;
  for (let i = 0; i < n; i++) { out.push(t); t += gap; gap = Math.max(min, gap - shrink); }
  return out;
}

/** One landing bounce, capped at `peak` (each segment eased; a curve that overshoots on its own would bounce twice). */
export const land = (rest = '', peak = 1.2, base = 1): Keyframe[] => [
  { opacity: 0, transform: `${rest} scale(0)`, easing: 'cubic-bezier(0.2, 0.8, 0.3, 1)' },
  { opacity: 1, transform: `${rest} scale(${peak * base})`, offset: 0.55, easing: 'ease-in-out' },
  { opacity: 1, transform: `${rest} scale(${base})` }, // ends where the element's own CSS rests
];

/** Which way the last page change went, so a first-visit entrance arrives from the same side as the page slide would. */
let travel: 'forward' | 'back' | 'depth' = 'depth';
export const setTravel = (dir: 'forward' | 'back' | 'depth') => { travel = dir; };
export const arrive = (rise = 14) => (travel === 'forward' ? 'translateX(24px)' : travel === 'back' ? 'translateX(-24px)' : `translateY(${rise}px)`);
