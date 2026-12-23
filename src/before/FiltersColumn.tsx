import './before.css';
import { useState, type KeyboardEvent } from 'react';
import type { Category, Side, TimeBucket, Use } from '../types';
import { TIME_BUCKETS } from '../types';
import type { FacetOptions, Filters } from '../lib/filters';

// Counts are plain numbers: rolling every count at once on each filter click was busy.
type Item = { key: string; label: string; count?: number; checked: boolean; disabled?: boolean };

/**
 * One filter group, one tab stop (design doc §9): arrows, Home and End move inside it. In a radio group moving also
 * picks; in a checkbox group Space toggles.
 */
function Group({ label, kind, items, onPick, className = '' }: { label: string; kind: 'radio' | 'checkbox'; items: Item[]; onPick(key: string): void; className?: string }) {
  const enabled = items.filter((i) => !i.disabled);
  const stop = enabled.find((i) => i.checked) ?? enabled[0];
  const onKey = (e: KeyboardEvent<HTMLDivElement>) => {
    const keys = enabled.map((i) => i.key);
    const from = keys.indexOf((e.target as HTMLElement).dataset.key ?? '');
    const to = e.key === 'ArrowDown' || e.key === 'ArrowRight' ? Math.min(keys.length - 1, from + 1)
      : e.key === 'ArrowUp' || e.key === 'ArrowLeft' ? Math.max(0, from - 1)
      : e.key === 'Home' ? 0 : e.key === 'End' ? keys.length - 1 : -1;
    if (to < 0 || from < 0) return;
    e.preventDefault();
    e.currentTarget.querySelector<HTMLButtonElement>(`[data-key="${keys[to]}"]`)?.focus();
    if (kind === 'radio' && to !== from) onPick(keys[to]);
  };
  return (
    <div role={kind === 'radio' ? 'radiogroup' : 'group'} aria-label={label} className={`fgroup ${className}`} onKeyDown={onKey}>
      {items.map((i) => (
        <button key={i.key} type="button" role={kind} aria-checked={i.checked} data-key={i.key} disabled={i.disabled}
          tabIndex={i === stop ? 0 : -1} className={`fopt${i.checked ? ' on' : ''}`} onClick={() => onPick(i.key)}>
          {kind === 'checkbox' && <span className="tick" aria-hidden="true"><svg viewBox="0 0 12 12"><path d="M2 6.5 5 9l5-6" /></svg></span>}
          <span className="fl">{i.label}</span>
          {i.count !== undefined && <span className="n">{i.count}</span>}
        </button>
      ))}
    </div>
  );
}

const CATS: { id: Category; label: string }[] = [
  { id: 'sentinel', label: 'Sentinel' }, { id: 'recon', label: 'Recon' }, { id: 'smoke', label: 'Smokes' }, { id: 'mollie', label: 'Mollies' }, { id: 'flash', label: 'Flashes' },
];

/** The Before filters column (design doc §7.2): side, utility (Sentinel with setup/used), player or agent, time in round. */
export function FiltersColumn({ facets, filters, side, defaultCat, onSide, onChange, onReset, active }: {
  facets: FacetOptions | null;
  filters: Filters;
  side: Side;
  defaultCat: Category; // left out of the URL
  onSide(s: Side): void;
  onChange(patch: Record<string, string | undefined>): void;
  onReset(): void;
  active: boolean;
}) {
  const who = filters.player !== 'all' ? `p:${filters.player}` : filters.agent !== 'all' ? `a:${filters.agent}` : 'all';
  const cat = filters.category;
  const allCount = Object.values(facets?.categories ?? {}).reduce((a, b) => a + b, 0);
  const [open, setOpen] = useState(false); // phones only: wide screens always show every filter
  const picked = [
    cat === 'sentinel' && filters.use !== 'all' && (filters.use === 'setup' ? 'Setup' : 'Used'),
    filters.player !== 'all' ? filters.player : filters.agent !== 'all' ? filters.agent : 'Everyone',
    TIME_BUCKETS.filter((b) => filters.time.includes(b.id)).map((b) => b.label).join(', ') || 'all times',
  ].filter(Boolean).join(', ');
  return (
    <div className="fcol">
      <h2 className="fh">Side</h2>
      <Group label="Side" kind="radio" onPick={(k) => onSide(k as Side)}
        items={[{ key: 'defence', label: 'Defence', checked: side === 'defence' }, { key: 'attack', label: 'Attack', checked: side === 'attack' }]} />

      <h2 className="fh">Utility</h2>
      <Group label="Utility" kind="radio" onPick={(k) => onChange({ cat: k === defaultCat ? undefined : k, use: undefined, player: undefined, agent: undefined, ability: undefined })}
        items={[{ key: 'all', label: 'All utility', count: allCount, checked: cat === 'all' },
          ...CATS.map((c) => ({ key: c.id, label: c.label, count: facets?.categories[c.id] ?? 0, checked: cat === c.id, disabled: cat !== c.id && (facets?.categories[c.id] ?? 0) === 0 }))]} />
      <button type="button" className="fmore-btn" aria-expanded={open} aria-controls="more-filters" onClick={() => setOpen(!open)}>
        <span>{cat === 'sentinel' ? 'Setup, player and time' : 'Player and time'}</span>
        <span className="picked">{picked}</span>
        <svg viewBox="0 0 12 12" aria-hidden="true"><path d="M2 4l4 4 4-4" /></svg>
      </button>
      <div id="more-filters" className={`fmore${open ? ' open' : ''}`}>
        {cat === 'sentinel' && (
          <Group label="Sentinel use" kind="radio" className="sub" onPick={(k) => onChange({ use: k === 'all' ? undefined : k })}
            items={[
              { key: 'all', label: 'Setup and used', checked: filters.use === 'all' },
              ...(['setup', 'used'] as Use[]).map((u) => ({ key: u, label: u === 'setup' ? 'Setup' : 'Used', count: facets?.uses[u] ?? 0, checked: filters.use === u, disabled: filters.use !== u && (facets?.uses[u] ?? 0) === 0 })),
            ]} />
        )}

        <h2 className="fh"><label htmlFor="who">Player or agent</label></h2>
        <select id="who" className="fselect" value={who} onChange={(e) => {
          const v = e.target.value;
          onChange({ player: v.startsWith('p:') ? v.slice(2) : undefined, agent: v.startsWith('a:') ? v.slice(2) : undefined });
        }}>
          <option value="all">Everyone</option>
          {who.startsWith('p:') && !facets?.players.some((p) => `p:${p.value}` === who) && <option value={who}>{who.slice(2)} (0)</option>}
          <optgroup label="Players">{facets?.players.map((p) => <option key={p.value} value={`p:${p.value}`}>{p.value} ({p.count})</option>)}</optgroup>
          <optgroup label="Agents">{facets?.agents.map((a) => <option key={a.value} value={`a:${a.value}`}>{a.value} ({a.count})</option>)}</optgroup>
        </select>

        <h2 className="fh">Time in round</h2>
        <Group label="Time in round" kind="checkbox" onPick={(k) => {
          const cur = new Set(filters.time);
          cur.has(k as TimeBucket) ? cur.delete(k as TimeBucket) : cur.add(k as TimeBucket);
          onChange({ time: [...cur].join(',') || undefined });
        }}
          items={TIME_BUCKETS.map((b) => {
            const n = facets?.times[b.id] ?? 0;
            const on = filters.time.includes(b.id);
            return { key: b.id, label: b.label, count: n, checked: on, disabled: !on && n === 0 };
          })} />

        <button type="button" className="btn freset" disabled={!active} onClick={onReset}>Reset filters</button>
      </div>
    </div>
  );
}
