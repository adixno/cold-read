import { describe, expect, it } from 'vitest';
import { direction, pagePath } from '../src/lib/pageTransition';

describe('pagePath: which link clicks get a page fade', () => {
  const here = 'http://localhost:5173/methodology?opp=x';
  it('another page in the app fades, keeping its query', () => {
    expect(pagePath('http://localhost:5173/before?opp=x&map=haven', here, '/')).toBe('/before?opp=x&map=haven');
    expect(pagePath('/', here, '/')).toBe('/');
  });
  it('same page (filters, #section) and other sites do not', () => {
    expect(pagePath('/methodology#limits', here, '/')).toBeNull();
    expect(pagePath('/methodology?opp=y', here, '/')).toBeNull();
    expect(pagePath('https://example.com/before', here, '/')).toBeNull();
  });
  it('strips a sub-folder base (GitHub Pages) and ignores links outside it', () => {
    const sub = 'https://a.github.io/cold-read/methodology';
    expect(pagePath('https://a.github.io/cold-read/track-record', sub, '/cold-read/')).toBe('/track-record');
    expect(pagePath('https://a.github.io/cold-read', sub, '/cold-read/')).toBe('/');
    expect(pagePath('https://a.github.io/other/x', sub, '/cold-read/')).toBeNull();
  });
});

describe('direction: which way the page slides', () => {
  const tabs = ['/', '/before', '/after', '/track-record', '/methodology'];
  it('right along the tabs is forward, left is back', () => {
    expect(direction('/before', '/after', tabs)).toBe('forward');
    expect(direction('/', '/methodology', tabs)).toBe('forward');
    expect(direction('/methodology', '/before', tabs)).toBe('back');
  });
  it('pages outside the tabs, or the same tab, go in depth', () => {
    expect(direction('/after', '/report', tabs)).toBe('depth');
    expect(direction('/demo', '/before', tabs)).toBe('depth');
    expect(direction('/after', '/after', tabs)).toBe('depth');
  });
});
