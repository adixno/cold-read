/**
 * Moves number labels apart so overlapping dots stay readable. Dots themselves never move (design doc §7.1):
 * only labels shift, by at most `maxShiftPx`, and the same input always gives the same layout.
 *
 * Labels closer than `minPx` are grouped; each group's labels are spread evenly on a small circle around the
 * group's centre, as wide as the shift limit allows.
 */
export function relaxLabels(
  points: { id: string; x: number; y: number }[], // normalised 0..1 map coordinates
  sizePx: number, // rendered map width
  minPx = 22,
  maxShiftPx = 11,
): Record<string, { dx: number; dy: number }> {
  const px = points.map((p) => ({ id: p.id, x: p.x * sizePx, y: p.y * sizePx }));
  // group labels that overlap, directly or through a neighbour
  const parent = px.map((_, i) => i);
  const root = (i: number): number => (parent[i] === i ? i : (parent[i] = root(parent[i])));
  for (let a = 0; a < px.length; a++)
    for (let b = a + 1; b < px.length; b++)
      if (Math.hypot(px[a].x - px[b].x, px[a].y - px[b].y) < minPx) parent[root(a)] = root(b);
  const groups = new Map<number, number[]>();
  px.forEach((_, i) => groups.set(root(i), [...(groups.get(root(i)) ?? []), i]));

  const out: Record<string, { dx: number; dy: number }> = {};
  for (const members of groups.values()) {
    if (members.length === 1) { out[px[members[0]].id] = { dx: 0, dy: 0 }; continue; }
    const n = members.length;
    const cx = members.reduce((s, i) => s + px[i].x, 0) / n;
    const cy = members.reduce((s, i) => s + px[i].y, 0) / n;
    const r = Math.min(maxShiftPx, minPx / (2 * Math.sin(Math.PI / n)));
    // order around the circle by each label's own direction from the centre (ties by id), so labels stay near their dots
    const order = [...members].sort((a, b) => {
      const da = Math.atan2(px[a].y - cy, px[a].x - cx), db = Math.atan2(px[b].y - cy, px[b].x - cx);
      return da - db || px[a].id.localeCompare(px[b].id);
    });
    order.forEach((i, k) => {
      const ang = -Math.PI / 2 + (2 * Math.PI * k) / n;
      let dx = cx + r * Math.cos(ang) - px[i].x;
      let dy = cy + r * Math.sin(ang) - px[i].y;
      const m = Math.hypot(dx, dy);
      if (m > maxShiftPx) { dx *= maxShiftPx / m; dy *= maxShiftPx / m; }
      out[px[i].id] = { dx: Math.trunc(dx * 100) / 100, dy: Math.trunc(dy * 100) / 100 }; // toward zero: never past the limit
    });
  }
  return out;
}
