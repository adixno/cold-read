import type { Label } from '../types';

export const pct = (v: number, digits = 0) => `${(v * 100).toFixed(digits)}%`;
export const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

export const LABELS: Record<Label, { text: string; icon: string; blurb: string }> = {
  habit: {
    text: 'Their habit',
    icon: '▲',
    blurb: 'Enough of their own rounds, clearly different from the league. Prepare for it.',
  },
  standard: {
    text: 'Standard',
    icon: '●',
    blurb: 'Their rounds look like the league’s. Prepare for the map, not for them.',
  },
  too_few: {
    text: 'Too few rounds',
    icon: '○',
    blurb: 'Not enough of their own rounds to say. Check early in the match.',
  },
};

// one shared formatter: toLocaleDateString with options builds a new one per call, ~45 ms per click over the real match list
const dateFmt = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
export const fmtDate = (iso: string) => dateFmt.format(new Date(iso + 'T00:00:00'));
