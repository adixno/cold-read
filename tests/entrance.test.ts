import { describe, expect, it } from 'vitest';
import { numberIn, wave } from '../src/lib/entrance';

describe('wave: entrance delays that quicken', () => {
  it('starts at start, shrinks each gap, never below min', () => {
    expect(wave(5, 100, 90, 20, 50)).toEqual([100, 190, 260, 310, 360]);
    expect(wave(0, 0, 10, 1, 1)).toEqual([]);
  });
});

describe('numberIn: the number a count-up runs to, and the text around it', () => {
  it('keeps sign, decimals and unit', () => {
    const n = numberIn('+3.2 pts')!;
    expect(n.to).toBe(3.2);
    expect(n.format(0)).toBe('+0.0 pts');
    expect(n.format(3.2)).toBe('+3.2 pts');
  });
  it('keeps thousands separators', () => {
    const n = numberIn('1,850')!;
    expect(n.to).toBe(1850);
    expect(n.format(1234.4)).toBe('1,234');
    expect(numberIn('+4.9 points')!.format(2.45)).toBe('+2.5 points');
  });
  it('does not count a text with two numbers (halfway it would read backwards)', () => {
    expect(numberIn('51% vs 15%')).toBeNull();
    expect(numberIn('603 of 1,850')).toBeNull();
  });
  it('leaves text without a number alone', () => {
    expect(numberIn('no numbers')).toBeNull();
  });
});
