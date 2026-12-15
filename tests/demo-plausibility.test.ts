import { readFileSync, readdirSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { Index, MatchFile, ScoutingFile } from '../src/types';
import { getMapData, onFloor } from '../src/lib/maps-data';
import { buildFindings } from '../src/lib/summary';

const ids = readdirSync('public/data/matches').map((f) => f.replace('.json', ''));
const load = (id: string) => JSON.parse(readFileSync(`public/data/matches/${id}.json`, 'utf8')) as MatchFile;

describe('demo matches look like real play', () => {
  for (const id of ids) {
    it(`${id}: every position, cast, kill and plant is on the floor`, () => {
      const m = load(id);
      const map = getMapData(m.mapId)!;
      expect(map, m.mapId).toBeDefined();
      const off: string[] = [];
      const check = (what: string, x: number | null | undefined, y: number | null | undefined) => {
        if (x == null || y == null) return;
        if (!onFloor(map, x, y)) off.push(`${what} (${x}, ${y})`);
      };
      for (const r of m.rounds) {
        for (const p of r.positions) check(`r${r.n} position ${p.player}`, p.x, p.y);
        for (const c of r.casts) check(`r${r.n} cast ${c.player}`, c.x, c.y);
        for (const k of r.kills) { check(`r${r.n} victim`, k.x, k.y); check(`r${r.n} killer`, k.kx, k.ky); }
        if (r.spike) check(`r${r.n} plant`, r.spike.x, r.spike.y);
      }
      expect(off).toEqual([]);
    });
  }

  it('demo-m2 is the clean match and every other demo match has a finding', () => {
    for (const id of ids) {
      const n = buildFindings(load(id)).length;
      if (id === 'demo-m2') expect(n, id).toBe(0);
      else expect(n, id).toBeGreaterThan(0);
    }
  });

  it('repeated setups spread around their spot instead of stacking on one pixel', () => {
    const spreads = ids.flatMap((id) => buildFindings(load(id)).filter((f) => f.kind === 'setup').map((f) => {
      const pts = f.points.filter((p) => p.counted);
      const cx = pts.reduce((a, p) => a + p.x, 0) / pts.length;
      const cy = pts.reduce((a, p) => a + p.y, 0) / pts.length;
      return Math.max(...pts.map((p) => Math.hypot(p.x - cx, p.y - cy)));
    }));
    expect(spreads.length).toBeGreaterThan(0);
    expect(Math.max(...spreads)).toBeGreaterThan(0.015);
  });

  it('sentinel casts carry setup or used', () => {
    for (const id of ids) for (const r of load(id).rounds) for (const c of r.casts) if (c.category === 'sentinel') expect(['setup', 'used']).toContain(c.use);
  });
});

describe('demo scouting files: the rounds behind every spot sit on the floor', () => {
  const files = readdirSync('public/data/scouting');
  for (const f of files) {
    it(`${f}: spots and their casts are on the floor; sentinel casts carry use`, () => {
      const s = JSON.parse(readFileSync(`public/data/scouting/${f}`, 'utf8')) as ScoutingFile;
      const map = getMapData(s.mapId)!;
      const bad: string[] = [];
      for (const sp of s.spots) {
        if (!onFloor(map, sp.x, sp.y)) bad.push(`spot ${sp.id}`);
        for (const c of sp.casts) {
          if (typeof c.x !== 'number' || typeof c.y !== 'number' || !onFloor(map, c.x, c.y)) bad.push(`${sp.id} G${c.g}R${c.r} at ${c.x},${c.y}`);
          if (sp.category === 'sentinel' && c.use !== 'setup' && c.use !== 'used') bad.push(`${sp.id} G${c.g}R${c.r} has no use`);
        }
      }
      expect(bad.slice(0, 5)).toEqual([]);
    });
  }

  it('no demo spot name repeats within one side and utility type', () => {
    for (const f of files) {
      const s = JSON.parse(readFileSync(`public/data/scouting/${f}`, 'utf8')) as ScoutingFile;
      const seen = new Map<string, number>();
      for (const sp of s.spots) { const k = `${sp.side} ${sp.category} ${sp.name}`; seen.set(k, (seen.get(k) ?? 0) + 1); }
      expect([...seen].filter(([, n]) => n > 1).map(([k]) => `${f}: ${k}`)).toEqual([]);
    }
  });

  it('the demo index lists every map in src/data/maps, and some map has no games for anyone', () => {
    const index = JSON.parse(readFileSync('public/data/index.json', 'utf8')) as Index;
    const repoMaps = readdirSync('src/data/maps').map((f) => f.replace('.json', '')).sort();
    expect(index.maps.map((m) => m.id).sort()).toEqual(repoMaps);
    expect(index.maps.some((m) => index.opponents.every((o) => !o.gamesOnMap[m.id]))).toBe(true);
  });
});
