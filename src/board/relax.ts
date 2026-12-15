type Rect = { x: number; y: number; w: number; h: number };
const hits = (a: Rect, b: Rect, pad = 0) => a.x < b.x + b.w + pad && b.x < a.x + a.w + pad && a.y < b.y + b.h && b.y < a.y + a.h;

/** Where a stack's list of round numbers goes, in px: centred under the stack, `gapPx` below its lowest dot. */
export function stackTag(members: { id: string; x: number; y: number }[], sizePx: number, gapPx = 13): Rect {
  const w = members.reduce((s, m) => s + m.id.length * 6.5, 0) + 5 * (members.length - 1) + 12; // 12 px bold condensed digits
  const cx = (members.reduce((s, m) => s + m.x, 0) / members.length) * sizePx;
  return { x: cx - w / 2, y: Math.max(...members.map((m) => m.y)) * sizePx + gapPx, w, h: 18 };
}

/** The same list moved to the first of below, above, right, left of the stack that covers no rect in `avoid`. */
function tagSpot(members: { id: string; x: number; y: number }[], sizePx: number, avoid: Rect[]): Rect {
  const below = stackTag(members, sizePx);
  const xs = members.map((m) => m.x * sizePx), ys = members.map((m) => m.y * sizePx);
  const cy = (Math.min(...ys) + Math.max(...ys)) / 2 - below.h / 2;
  const cands = [below, { ...below, y: Math.min(...ys) - 13 - below.h }, { ...below, x: Math.max(...xs) + 14, y: cy }, { ...below, x: Math.min(...xs) - 14 - below.w, y: cy }];
  return cands.find((c) => !avoid.some((a) => hits(c, a))) ?? below;
}

/**
 * Keeps number labels readable where dots overlap. Dots never move (design doc §7.1), and labels never leave their
 * dot: moving a label off its disc left the dot showing beside it, so two rounds looked like three marks.
 *
 * Dots closer than `minPx` (labels are 21 px discs) are grouped, directly or through a neighbour. Each group of 2+
 * is stacked: `stackOf` maps each of its ids to the group's first id, and the caller hides those labels and shows
 * one list of their numbers at `tags[first id]` (px, top-left): under the group, or above, right or left of it when
 * that spot would cover another dot or list. Ids not in `stackOf` keep their own label. Stacks whose lists would touch are merged into one.
 * The same input always gives the same layout.
 */
export function stackLabels(
  points: { id: string; x: number; y: number }[], // normalised 0..1 map coordinates
  sizePx: number, // rendered map width
  minPx = 22,
): { stackOf: Record<string, string>; tags: Record<string, Rect> } {
  const px = points.map((p) => ({ id: p.id, x: p.x * sizePx, y: p.y * sizePx }));
  const parent = px.map((_, i) => i);
  const root = (i: number): number => (parent[i] === i ? i : (parent[i] = root(parent[i])));
  const join = (a: number, b: number) => { const ra = root(a), rb = root(b); if (ra !== rb) parent[Math.max(ra, rb)] = Math.min(ra, rb); };
  for (let a = 0; a < px.length; a++)
    for (let b = a + 1; b < px.length; b++)
      if (Math.hypot(px[a].x - px[b].x, px[a].y - px[b].y) < minPx) join(a, b);
  const groupsOf = () => {
    const g = new Map<number, number[]>();
    px.forEach((_, i) => g.set(root(i), [...(g.get(root(i)) ?? []), i]));
    return [...g.values()];
  };

  // merge stacks whose number lists would touch, until none do
  for (let changed = true; changed;) {
    changed = false;
    const stacks = groupsOf().filter((m) => m.length >= 2);
    const tags = stacks.map((m) => stackTag(m.map((i) => points[i]), sizePx));
    for (let a = 0; a < stacks.length && !changed; a++)
      for (let b = a + 1; b < stacks.length && !changed; b++) {
        if (hits(tags[a], tags[b], 4)) { join(stacks[a][0], stacks[b][0]); changed = true; }
      }
  }

  const stackOf: Record<string, string> = {};
  const tags: Record<string, Rect> = {};
  const avoid: Rect[] = [];
  for (const m of groupsOf()) if (m.length >= 2) {
    for (const i of m) stackOf[px[i].id] = px[m[0]].id;
    const others = px.filter((_, i) => !m.includes(i)).map((p) => ({ x: p.x - 11, y: p.y - 11, w: 22, h: 22 }));
    avoid.push((tags[px[m[0]].id] = tagSpot(m.map((i) => points[i]), sizePx, [...others, ...avoid])));
  }
  return { stackOf, tags };
}
const overlap = (a: Rect, b: Rect) => Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x)) * Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y));

/**
 * Where the finding's count box goes (design doc §7.1, "on whichever side has room"): right, left, below or above
 * the ring, `gapPx` away, whichever stays on the map and covers the least area of `avoid` (callout tapes, dots).
 * Ties keep the earlier side. All in px of the map; returns the box's top-left corner.
 */
export function placeBox(ring: { x: number; y: number; r: number }, box: { w: number; h: number }, mapPx: number, avoid: (Rect & { weight?: number })[], gapPx = 10, mapCorners = false) {
  const d = ring.r + gapPx, k = d * Math.SQRT1_2;
  const cands = [
    { x: ring.x + d, y: ring.y - box.h / 2 },
    { x: ring.x - d - box.w, y: ring.y - box.h / 2 },
    { x: ring.x - box.w / 2, y: ring.y + d },
    { x: ring.x - box.w / 2, y: ring.y - d - box.h },
    { x: ring.x + k, y: ring.y - k - box.h }, // corners, touching the ring at 45°
    { x: ring.x + k, y: ring.y + k },
    { x: ring.x - k - box.w, y: ring.y - k - box.h },
    { x: ring.x - k - box.w, y: ring.y + k },
  ];
  // small maps: the box rarely fits beside the ring, and the map's corners are empty space outside the playable area
  if (mapCorners) for (const x of [6, mapPx - box.w - 6]) for (const y of [6, mapPx - box.h - 6]) cands.push({ x, y });
  const cost = (c: { x: number; y: number }) => {
    const r = { ...c, ...box };
    const outside = box.w * box.h - overlap(r, { x: 0, y: 0, w: mapPx, h: mapPx });
    return outside * 10 + avoid.reduce((s, a) => s + overlap(r, a) * (a.weight ?? 1), 0);
  };
  let best = cands[0];
  for (const c of cands.slice(1)) if (cost(c) < cost(best)) best = c;
  return { left: Math.round(best.x), top: Math.round(best.y) };
}

/**
 * Callout tapes that would overlap (7 of 10 real maps have such pairs, e.g. Haven Mid Courtyard / Mid Window).
 * Tapes are taken in the given order (sites and the hot callout first); each keeps its spot above its point if that
 * is clear of the tapes kept so far, else flips to `flipPx` lower (below its point), else is hidden. Fixed tapes
 * (site letters) always stay. Returns only the tapes that move or hide.
 */
export function dodgeTapes(tapes: { id: string; r: Rect; fixed?: boolean }[], flipPx: (r: Rect) => number): Record<string, 'below' | 'off'> {
  const kept: Rect[] = [];
  const out: Record<string, 'below' | 'off'> = {};
  const grow = (r: Rect) => ({ x: r.x - 1, y: r.y - 1, w: r.w + 2, h: r.h + 2 }); // offset* sizes are rounded to whole px
  for (const t of tapes) {
    const at = grow(t.r), below = { ...at, y: at.y + flipPx(t.r) };
    if (t.fixed || !kept.some((k) => hits(at, k))) kept.push(at);
    else if (!kept.some((k) => hits(below, k))) { kept.push(below); out[t.id] = 'below'; }
    else out[t.id] = 'off';
  }
  return out;
}

/**
 * Print report marks (design doc §7.5): spots closer than `minPx` (a 20 px diamond) are pushed apart so every spot's
 * shape and round count shows. Spots at one point first fan out on a small circle; then overlapping marks are nudged
 * apart, but never more than 1.5 marks (`maxPx`) from their callout, so where a callout is too crowded some overlap
 * is left rather than a spot drawn somewhere it is not. Unlike round dots (which never move, §7.1) a spot's position
 * is only its callout's centre, so a small nudge is honest. Returns px offsets per id; deterministic.
 */
export function fanOut(points: { id: string; x: number; y: number }[], sizePx: number, minPx = 22, maxPx = minPx * 1.5): Record<string, { dx: number; dy: number }> {
  const home = points.map((p) => ({ x: p.x * sizePx, y: p.y * sizePx }));
  const at = home.map((p) => ({ ...p }));
  // spots at the same point have no direction to push along: start them on a circle
  const same = new Map<string, number[]>();
  home.forEach((p, i) => { const k = `${p.x.toFixed(1)},${p.y.toFixed(1)}`; same.set(k, [...(same.get(k) ?? []), i]); });
  for (const g of same.values()) {
    if (g.length < 2) continue;
    const r = Math.min(maxPx, minPx / (2 * Math.sin(Math.PI / g.length)));
    g.forEach((i, k) => { const a = -Math.PI / 2 + (2 * Math.PI * k) / g.length; at[i] = { x: home[i].x + r * Math.cos(a), y: home[i].y + r * Math.sin(a) }; });
  }
  for (let step = 0; step < 80; step++) {
    let moved = false;
    for (let a = 0; a < at.length; a++)
      for (let b = a + 1; b < at.length; b++) {
        const dx = at[b].x - at[a].x, dy = at[b].y - at[a].y, d = Math.hypot(dx, dy);
        if (d >= minPx - 1e-6) continue;
        const ux = d > 1e-6 ? dx / d : 1, uy = d > 1e-6 ? dy / d : 0, push = (minPx - d) / 2;
        at[a] = { x: at[a].x - ux * push, y: at[a].y - uy * push };
        at[b] = { x: at[b].x + ux * push, y: at[b].y + uy * push };
        moved = true;
      }
    for (let i = 0; i < at.length; i++) { // stay within maxPx of the callout
      const dx = at[i].x - home[i].x, dy = at[i].y - home[i].y, d = Math.hypot(dx, dy);
      if (d > maxPx) at[i] = { x: home[i].x + (dx / d) * maxPx, y: home[i].y + (dy / d) * maxPx };
    }
    if (!moved) break;
  }
  return Object.fromEntries(points.map((p, i) => [p.id, { dx: at[i].x - home[i].x, dy: at[i].y - home[i].y }]));
}
