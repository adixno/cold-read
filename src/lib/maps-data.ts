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

// One glob per key: the build keeps only the keys the app reads, so the floor masks (~36 KB, used by tests and the
// mock-data scripts only) never ship to visitors.
const ids = import.meta.glob<string>('../data/maps/*.json', { eager: true, import: 'id' });
const names = import.meta.glob<string>('../data/maps/*.json', { eager: true, import: 'name' });
const images = import.meta.glob<string>('../data/maps/*.json', { eager: true, import: 'image' });
const callouts = import.meta.glob<Callout[]>('../data/maps/*.json', { eager: true, import: 'callouts' });
const offFloors = import.meta.glob<string[]>('../data/maps/*.json', { eager: true, import: 'offFloor' });
const floors = import.meta.glob<MapData['floor']>('../data/maps/*.json', { eager: true, import: 'floor' });
const byId: Record<string, Omit<MapData, 'floor'>> = Object.fromEntries(Object.keys(ids).map((f) => [ids[f], { id: ids[f], name: names[f], image: images[f], callouts: callouts[f], offFloor: offFloors[f] }]));
const floorOf = (id: string) => floors[Object.keys(ids).find((f) => ids[f] === id) ?? ''];

export const getMapData = (id: string): Omit<MapData, 'floor'> | undefined => byId[id];
export const allMapData = (): Omit<MapData, 'floor'>[] => Object.values(byId);
export const mapImageUrl = (m: Pick<MapData, 'image'>): string => `${import.meta.env.BASE_URL}${m.image}`;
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
export function onFloor(m: { id: string; floor?: MapData['floor'] }, x: number, y: number): boolean {
  const floor = m.floor ?? floorOf(m.id);
  let grid = cache.get(floor);
  if (!grid) { grid = decodeFloor(floor); cache.set(floor, grid); }
  const n = floor.n;
  if (x < 0 || y < 0 || x >= 1 || y >= 1) return false;
  return grid[Math.floor(y * n) * n + Math.floor(x * n)] === 1;
}
