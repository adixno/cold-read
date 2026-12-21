import type { Label, TrackRecordFile } from '../types';

export interface TrackSummary {
  total: number;
  hits: number;
  rate: number;
  /** Hits for the lazy baseline (league share for each spot) on the same findings. */
  leagueHits: number;
  byLabel: Record<Label, { total: number; hits: number }>;
}

export function summariseTrack(file: TrackRecordFile): TrackSummary {
  const byLabel: TrackSummary['byLabel'] = { habit: { total: 0, hits: 0 }, standard: { total: 0, hits: 0 }, too_few: { total: 0, hits: 0 } };
  let total = 0;
  let hits = 0;
  let leagueHits = 0;
  for (const m of file.matches) {
    for (const f of m.findings) {
      total++;
      byLabel[f.label].total++;
      if (f.leagueHit) leagueHits++;
      if (f.hit) {
        hits++;
        byLabel[f.label].hits++;
      }
    }
  }
  return { total, hits, rate: total ? hits / total : 0, leagueHits, byLabel };
}

/** Track record scatter (design doc §7.3): both axes run 0 to the largest share plus 5 points, rounded up to the next 10, at most 100%. */
export function scatterDomain(points: { x: number; y: number }[]): number {
  const top = Math.max(0, ...points.flatMap((p) => [p.x, p.y])) + 0.05;
  return Math.min(1, Math.max(1, Math.ceil(top * 10 - 1e-9)) / 10); // 1e-9: 0.35 + 0.05 is 0.4000000000000001
}
