import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

// Reads the colour tokens straight from the stylesheet, so the test checks what ships.
const css = readFileSync('src/styles/tokens.css', 'utf8');
const token = (name: string): string => {
  const m = css.match(new RegExp(`--${name}:\\s*(#[0-9a-fA-F]{6})`));
  if (!m) throw new Error(`token --${name} not found as a 6-digit hex`);
  return m[1];
};

const lum = (hex: string) => {
  const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
};
const ratio = (a: string, b: string) => {
  const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
};

// Which text token may sit on which surface (design §6: --t3 only on --bg and --s1).
const PAIRS: [string, string[]][] = [
  ['t1', ['bg', 's1', 's2', 's3']],
  ['t2', ['bg', 's1', 's2', 's3']],
  ['t3', ['bg', 's1']],
  ['bg', ['read', 'ally', 'enemy', 't1']], // dark text on coloured fills and on light buttons
];

describe('text contrast', () => {
  for (const [text, surfaces] of PAIRS) {
    for (const s of surfaces) {
      it(`--${text} on --${s} is at least 4.5:1`, () => {
        expect(ratio(token(text), token(s))).toBeGreaterThanOrEqual(4.5);
      });
    }
  }
  it('all neutrals share one warm hue', () => {
    const hue = (hex: string) => {
      const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
      const max = Math.max(r, g, b), min = Math.min(r, g, b), d = max - min;
      if (d === 0) return null;
      const h = max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
      return (h * 60 + 360) % 360;
    };
    for (const n of ['bg', 's1', 's2', 's3', 't1', 't2', 't3']) {
      const h = hue(token(n));
      expect(h, `--${n}`).not.toBeNull();
      expect(h!, `--${n} hue`).toBeGreaterThanOrEqual(25);
      expect(h!, `--${n} hue`).toBeLessThanOrEqual(50);
    }
  });
});
