import { readFileSync, readdirSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { decodeFloor, onFloor, type MapData } from '../src/lib/maps-data';

const dir = 'src/data/maps';
const files = readdirSync(dir).filter((f) => f.endsWith('.json'));
const maps = files.map((f) => JSON.parse(readFileSync(`${dir}/${f}`, 'utf8')) as MapData);

describe('per-map data from valorant-api', () => {
  it('has the competitive maps, including Haven, Bind and Ascent', () => {
    const ids = maps.map((m) => m.id);
    for (const id of ['haven', 'bind', 'ascent']) expect(ids).toContain(id);
  });

  for (const m of maps) {
    it(`${m.id}: floor mask is 128 x 128 and every callout is on the floor`, () => {
      expect(m.floor.n).toBe(128);
      expect(decodeFloor(m.floor).length).toBe(128 * 128);
      expect(m.callouts.length).toBeGreaterThan(5);
      // callouts valorant-api puts far from any floor are kept in place and listed (a sign of a coordinate error)
      for (const c of m.callouts) if (!m.offFloor.includes(c.name)) expect(onFloor(m, c.x, c.y), `${m.id} ${c.name}`).toBe(true);
      expect(m.image).toBe(`maps/${m.id}.png`);
    });
  }

  it('the demo maps have no callout off the floor', () => {
    for (const id of ['haven', 'bind', 'ascent']) expect(maps.find((m) => m.id === id)!.offFloor, id).toEqual([]);
  });

  it('Haven keeps C Long and C Lobby, moved onto the floor', () => {
    const haven = maps.find((m) => m.id === 'haven')!;
    for (const name of ['C Long', 'C Lobby']) {
      const c = haven.callouts.find((x) => x.name === name);
      expect(c, name).toBeDefined();
      expect(onFloor(haven, c!.x, c!.y)).toBe(true);
    }
  });

  it('agent portraits exist for the sentinels, as small local files', () => {
    const agents = JSON.parse(readFileSync('src/data/agents.json', 'utf8')) as Record<string, { icon: string }>;
    for (const a of ['Killjoy', 'Cypher', 'Sage', 'Chamber', 'Deadlock', 'Vyse', 'Veto']) {
      expect(agents[a]?.icon, a).toMatch(/^agents\/[0-9a-f-]+\.png$/);
      const png = readFileSync(`public/${agents[a].icon}`);
      expect(png.readUInt32BE(16), `${a} width`).toBeLessThanOrEqual(96); // 1024 px icons cost a decode per repaint
    }
  });
});
