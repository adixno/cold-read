// Per-map data generated from valorant-api by scripts/map-floor.py (no GRID data).
import agents from '../data/agents.json';

export interface Callout { name: string; region: string; x: number; y: number }
export interface MapData {
  id: string;
  name: string;
  image: string; // path under the site root, e.g. maps/haven.png
  callouts: Callout[];
  offFloor: string[]; // callouts valorant-api puts far from any floor, kept in place
  floor: { n: number; bits: string };
}

const files = import.meta.glob<MapData>('../data/maps/*.json', { eager: true, import: 'default' });
const byId: Record<string, MapData> = Object.fromEntries(Object.values(files).map((m) => [m.id, m]));

export const getMapData = (id: string): MapData | undefined => byId[id];
export const allMapData = (): MapData[] => Object.values(byId);
export const mapImageUrl = (m: MapData): string => `${import.meta.env.BASE_URL}${m.image}`;
export const agentIcon = (agent: string): string | undefined => { const i = (agents as Record<string, { icon: string }>)[agent]?.icon; return i && `${import.meta.env.BASE_URL}${i}`; };

/** Row-major floor bitset (least significant bit first in each byte), 1 = floor. */
export function decodeFloor(f: { n: number; bits: string }): Uint8Array {
  const raw = Uint8Array.from(atob(f.bits), (c) => c.charCodeAt(0));
  const out = new Uint8Array(f.n * f.n);
  for (let k = 0; k < out.length; k++) out[k] = (raw[k >> 3] >> (k & 7)) & 1;
  return out;
}

const cache = new WeakMap<object, Uint8Array>();
/** True if the normalised point (0..1, top-left origin) lies on walkable floor. */
export function onFloor(m: Pick<MapData, 'floor'>, x: number, y: number): boolean {
  let grid = cache.get(m.floor);
  if (!grid) { grid = decodeFloor(m.floor); cache.set(m.floor, grid); }
  const n = m.floor.n;
  if (x < 0 || y < 0 || x >= 1 || y >= 1) return false;
  return grid[Math.floor(y * n) * n + Math.floor(x * n)] === 1;
}
