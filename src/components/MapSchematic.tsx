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

export function MapSchematic({ id, name, sites }: { id?: string; name: string; sites: string[] }) {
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
