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

export const fmtDate = (iso: string) =>
  new Date(iso + 'T00:00:00').toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
