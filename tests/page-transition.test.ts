import { describe, expect, it } from 'vitest';
import { direction } from '../src/lib/pageTransition';

describe('direction: tab moves switch instantly, the rest rise in', () => {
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
