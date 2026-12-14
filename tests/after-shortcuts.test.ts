import { describe, expect, it } from 'vitest';
import { shortcutFor } from '../src/after/shortcuts';

const t = (tag: string, extra: Partial<{ isContentEditable: boolean; insideMain: boolean }> = {}) => ({ tagName: tag, isContentEditable: false, insideMain: true, ...extra });

describe('shortcutFor', () => {
  it('maps keys to actions on the board', () => {
    expect(shortcutFor({ key: '1' }, t('BUTTON'), true, 6)).toEqual({ kind: 'finding', index: 0 });
    expect(shortcutFor({ key: '6' }, t('DIV'), true, 6)).toEqual({ kind: 'finding', index: 5 });
    expect(shortcutFor({ key: 'r' }, t('DIV'), true, 6)).toEqual({ kind: 'replay' });
    expect(shortcutFor({ key: 'R' }, t('DIV'), true, 6)).toEqual({ kind: 'replay' });
    expect(shortcutFor({ key: 'Escape' }, t('DIV'), true, 6)).toEqual({ kind: 'back' });
    expect(shortcutFor({ key: 'c' }, t('DIV'), true, 6)).toEqual({ kind: 'callouts' });
  });
  it('ignores a finding number that is not on screen', () => {
    expect(shortcutFor({ key: '4' }, t('DIV'), true, 3)).toBeNull();
  });
  it('never fires while typing or with modifier keys', () => {
    for (const tag of ['INPUT', 'TEXTAREA', 'SELECT']) expect(shortcutFor({ key: 'r' }, t(tag), true, 6)).toBeNull();
    expect(shortcutFor({ key: 'r' }, t('DIV', { isContentEditable: true }), true, 6)).toBeNull();
    expect(shortcutFor({ key: 'r', ctrlKey: true }, t('DIV'), true, 6)).toBeNull();
    expect(shortcutFor({ key: '1', metaKey: true }, t('DIV'), true, 6)).toBeNull();
  });
  it('never fires outside the page content or when switched off', () => {
    expect(shortcutFor({ key: 'r' }, t('BUTTON', { insideMain: false }), true, 6)).toBeNull();
    expect(shortcutFor({ key: 'r' }, t('DIV'), false, 6)).toBeNull();
  });
});
