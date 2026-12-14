// Single-key shortcuts for the After page (design doc §7.1, §9; WCAG 2.1.4): only while focus is inside the page
// content and not in a text field, never with Ctrl/Alt/Meta, and never when switched off in Help.
export type Shortcut = { kind: 'finding'; index: number } | { kind: 'replay' } | { kind: 'back' } | { kind: 'callouts' };

export const SHORTCUTS_KEY = 'coldread-shortcuts'; // localStorage: 'off' disables them

export function shortcutFor(
  e: { key: string; ctrlKey?: boolean; altKey?: boolean; metaKey?: boolean },
  target: { tagName: string; isContentEditable: boolean; insideMain: boolean },
  enabled: boolean,
  visibleFindings: number,
): Shortcut | null {
  if (!enabled || e.ctrlKey || e.altKey || e.metaKey) return null;
  if (!target.insideMain || target.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName)) return null;
  if (/^[1-6]$/.test(e.key)) {
    const index = Number(e.key) - 1;
    return index < visibleFindings ? { kind: 'finding', index } : null;
  }
  if (e.key === 'r' || e.key === 'R') return { kind: 'replay' };
  if (e.key === 'Escape') return { kind: 'back' };
  if (e.key === 'c' || e.key === 'C') return { kind: 'callouts' };
  return null;
}
