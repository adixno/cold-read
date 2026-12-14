import { describe, expect, it } from 'vitest';
import { pageTitle } from '../src/components/Layout';

describe('pageTitle', () => {
  it('names the page, then the site', () => {
    expect(pageTitle('/after')).toBe('After the match · Cold Read');
    expect(pageTitle('/methodology')).toBe('Method · Cold Read');
    expect(pageTitle('/report')).toBe('Scouting report · Cold Read');
  });
  it('is just the site name on Home and unknown paths', () => {
    expect(pageTitle('/')).toBe('Cold Read');
    expect(pageTitle('/nope')).toBe('Cold Read');
  });
});
