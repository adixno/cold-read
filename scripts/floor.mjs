// Map data for the demo generator: callouts and the floor mask from src/data/maps (made by scripts/map-floor.py).
// The page uses the same files through src/lib/maps-data.ts; the plausibility test checks generated points with that copy.
import fs from 'node:fs';
import path from 'node:path';

export function loadMap(id) {
  const m = JSON.parse(fs.readFileSync(path.resolve(`src/data/maps/${id}.json`), 'utf8'));
  const raw = Buffer.from(m.floor.bits, 'base64');
  const n = m.floor.n;
  const grid = new Uint8Array(n * n);
  for (let k = 0; k < grid.length; k++) grid[k] = (raw[k >> 3] >> (k & 7)) & 1;
  const onFloor = (x, y) => x >= 0 && y >= 0 && x < 1 && y < 1 && grid[Math.floor(y * n) * n + Math.floor(x * n)] === 1;
  const spawn = (side) => m.callouts.find((c) => c.region === side && c.name.endsWith('Spawn'));
  const att = spawn('Attacker');
  const def = spawn('Defender');
  const d2 = (c, s) => (c.x - s.x) ** 2 + (c.y - s.y) ** 2;
  // A callout belongs to the attackers' half when it is nearer their spawn; sites count as the defenders' ground.
  const isAttackSide = (c) => !/ Site$/.test(c.name) && d2(c, att) < d2(c, def);
  const playable = m.callouts.filter((c) => !c.name.endsWith('Spawn'));
  return { ...m, onFloor, attackSide: playable.filter(isAttackSide), defenceSide: playable.filter((c) => !isAttackSide(c)) };
}

/** A point near (x, y) on the floor: Gaussian-ish jitter, retried until it lands on floor, else the point itself. */
export function jitterOnFloor(map, x, y, rnd, sigma = 0.012) {
  for (let i = 0; i < 20; i++) {
    const g = () => (rnd() + rnd() + rnd() - 1.5) * sigma * 2;
    const px = Math.round((x + g()) * 1000) / 1000; // check the rounded point: rounding can cross a wall's edge
    const py = Math.round((y + g()) * 1000) / 1000;
    if (map.onFloor(px, py)) return { x: px, y: py };
  }
  return { x, y };
}
