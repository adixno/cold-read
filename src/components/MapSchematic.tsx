import { useEffect, useState } from 'react';
import { dataUrl, useIndex } from '../lib/data';
// Placeholder schematics, one layout per map. Swap for real minimap images by replacing the body with an <image>.
// Site columns match the mock-data coordinates: 3-site maps at x = .19/.51/.83, 2-site maps at x = .23/.77.
type Rect = [number, number, number, number, string?];

interface Layout {
  sites: Record<string, Rect>;
  lanes: Rect[];
  blocks: Rect[];
  labels: { x: number; y: number; t: string }[];
  extra?: React.ReactNode;
}

const LAYOUTS: Record<string, Layout> = {
  haven: {
    sites: { A: [80, 60, 220, 220], B: [400, 40, 220, 200], C: [720, 60, 220, 220] },
    lanes: [[120, 280, 140, 500], [440, 240, 140, 540], [760, 280, 140, 500]],
    blocks: [[120, 590, 780, 70, 'Garage / link']],
    labels: [
      { x: 190, y: 440, t: 'A Long' }, { x: 510, y: 300, t: 'Window' }, { x: 510, y: 740, t: 'Mid' }, { x: 830, y: 440, t: 'C Long' },
    ],
  },
  bind: {
    sites: { A: [110, 60, 240, 240], B: [650, 60, 240, 240] },
    lanes: [[160, 300, 140, 380], [700, 300, 140, 380]],
    blocks: [[400, 380, 200, 160, 'Hookah / Showers'], [160, 680, 680, 80, 'Lower hall']],
    labels: [{ x: 230, y: 500, t: 'A Short' }, { x: 770, y: 500, t: 'B Long' }],
    extra: (
      <g>
        <circle cx="360" cy="440" r="22" fill="#fff" stroke="#8c8165" strokeDasharray="5 4" strokeWidth="3" />
        <circle cx="640" cy="440" r="22" fill="#fff" stroke="#8c8165" strokeDasharray="5 4" strokeWidth="3" />
        <path d="M382 440 H618" stroke="#8c8165" strokeDasharray="5 4" strokeWidth="3" fill="none" />
        <text x="500" y="424" textAnchor="middle" fontSize="26" fill="#8c8165">teleporters</text>
      </g>
    ),
  },
  ascent: {
    sites: { A: [110, 60, 240, 240], B: [650, 60, 240, 240] },
    lanes: [[160, 300, 140, 420], [700, 300, 140, 420]],
    blocks: [[410, 200, 180, 520, 'Mid'], [300, 440, 110, 50], [590, 440, 110, 50], [400, 90, 200, 70, 'Market']],
    labels: [{ x: 230, y: 600, t: 'A Main' }, { x: 770, y: 600, t: 'B Main' }, { x: 500, y: 790, t: 'Courtyard' }],
  },
};

type Terrain = Record<string, { n: number; d: number[] }>;
let terrainPromise: Promise<Terrain> | null = null;
const terrainImg = new Map<string, string>();

function loadTerrain(): Promise<Terrain> {
  terrainPromise ??= fetch(dataUrl('terrain.json')).then((r) => (r.ok ? (r.json() as Promise<Terrain>) : {})).catch(() => ({}));
  return terrainPromise;
}

/** Turns the position-density grid into a soft teal silhouette (the walkable shape of the map, traced by where players cast abilities). */
function terrainToImage(t: { n: number; d: number[] }): string {
  const n = t.n;
  const blur = t.d.map((_, i) => {
    const x = i % n, y = Math.floor(i / n);
    let s = 0, c = 0;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      const xx = x + dx, yy = y + dy;
      if (xx >= 0 && yy >= 0 && xx < n && yy < n) { s += t.d[yy * n + xx]!; c++; }
    }
    return s / c;
  });
  const cv = document.createElement('canvas');
  cv.width = n; cv.height = n;
  const ctx = cv.getContext('2d')!;
  const img = ctx.createImageData(n, n);
  blur.forEach((v, i) => {
    const a = v < 14 ? 0 : Math.min(255, 70 + v * 0.75);
    img.data.set([120, 225, 210, a], i * 4);
  });
  ctx.putImageData(img, 0, 0);
  return cv.toDataURL();
}

function GridSchematic({ id, name }: { id?: string; name: string }) {
  const cols = 'ABCDEFGHIJ';
  const [src, setSrc] = useState<string | undefined>(id ? terrainImg.get(id) : undefined);
  useEffect(() => {
    if (!id || terrainImg.has(id)) { setSrc(id ? terrainImg.get(id) : undefined); return; }
    let live = true;
    void loadTerrain().then((t) => {
      const e = t[id];
      if (!e) return;
      const url = terrainToImage(e);
      terrainImg.set(id, url);
      if (live) setSrc(url);
    });
    return () => { live = false; };
  }, [id]);
  return (
    <svg className="schematic terrain" viewBox="0 0 1000 1000" preserveAspectRatio="none" aria-hidden="true">
      <rect width="1000" height="1000" fill="#0a3a40" />
      {src && <image href={src} x="0" y="0" width="1000" height="1000" preserveAspectRatio="none" />}
      {Array.from({ length: 11 }, (_, i) => (
        <g key={i}>
          <line x1={i * 100} y1="0" x2={i * 100} y2="1000" stroke="rgba(255,255,255,.14)" strokeWidth="2" />
          <line x1="0" y1={i * 100} x2="1000" y2={i * 100} stroke="rgba(255,255,255,.14)" strokeWidth="2" />
        </g>
      ))}
      {Array.from({ length: 10 }, (_, i) => (
        <g key={`t${i}`}>
          <text x={i * 100 + 50} y="34" textAnchor="middle" fontSize="28" fill="rgba(255,255,255,.55)">{cols[i]}</text>
          <text x="16" y={i * 100 + 62} fontSize="28" fill="rgba(255,255,255,.55)">{i + 1}</text>
        </g>
      ))}
      <text x="980" y="985" textAnchor="end" fontSize="24" fill="rgba(255,255,255,.55)">{name} · shape traced from where abilities were cast</text>
    </svg>
  );
}

export function MapSchematic({ id, name, sites, image }: { id?: string; name: string; sites: string[]; image?: string }) {
  const index = useIndex();
  if (image) return <img className="minimap-img" src={image} alt="" draggable={false} />;
  if (!index.demo) return <GridSchematic id={id} name={name} />;
  const layout = LAYOUTS[id ?? (sites.length === 3 ? 'haven' : 'bind')] ?? LAYOUTS.bind;
  return (
    <svg className="schematic" viewBox="0 0 1000 1000" preserveAspectRatio="none" aria-hidden="true">
      <rect width="1000" height="1000" fill="#eef1ee" />
      {layout.lanes.map((l, i) => <rect key={`l${i}`} x={l[0]} y={l[1]} width={l[2]} height={l[3]} fill="#dfe4df" stroke="#c4ccc4" />)}
      {layout.blocks.map((b, i) => (
        <g key={`b${i}`}>
          <rect x={b[0]} y={b[1]} width={b[2]} height={b[3]} fill="#d6dcd6" stroke="#b9c2b9" />
          {b[4] && <text x={b[0] + b[2] / 2} y={b[1] + b[3] / 2 + 8} textAnchor="middle" fontSize="26" fill="#7a867a">{b[4]}</text>}
        </g>
      ))}
      {layout.extra}
      {sites.map((s) => {
        const r = layout.sites[s];
        if (!r) return null;
        return (
          <g key={s}>
            <rect x={r[0]} y={r[1]} width={r[2]} height={r[3]} fill="#cfd8e6" stroke="#8fa2bf" strokeWidth="2" />
            <text x={r[0] + r[2] / 2} y={r[1] + r[3] / 2 + 28} textAnchor="middle" fontSize="90" fontWeight="700" fill="#7f93b2">{s}</text>
          </g>
        );
      })}
      {layout.labels.map((l) => <text key={l.t} x={l.x} y={l.y} textAnchor="middle" fontSize="24" fill="#8a948a">{l.t}</text>)}
      <rect x="350" y="860" width="300" height="100" fill="#e6dfd0" stroke="#bfb49a" strokeWidth="2" />
      <text x="500" y="918" textAnchor="middle" fontSize="34" fill="#8c8165">Attack spawn</text>
      <text x="980" y="985" textAnchor="end" fontSize="26" fill="#9aa59a">{name} · SCHEMATIC PLACEHOLDER</text>
    </svg>
  );
}
