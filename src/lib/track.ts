import type { Label, TrackRecordFile } from '../types';

export interface TrackSummary {
  total: number;
  hits: number;
  rate: number;
  byLabel: Record<Label, { total: number; hits: number }>;
}

export function summariseTrack(file: TrackRecordFile): TrackSummary {
  const byLabel: TrackSummary['byLabel'] = { habit: { total: 0, hits: 0 }, standard: { total: 0, hits: 0 }, too_few: { total: 0, hits: 0 } };
  let total = 0;
  let hits = 0;
  for (const m of file.matches) {
    for (const f of m.findings) {
      total++;
      byLabel[f.label].total++;
      if (f.hit) {
        hits++;
        byLabel[f.label].hits++;
      }
    }
  }
  return { total, hits, rate: total ? hits / total : 0, byLabel };
}
