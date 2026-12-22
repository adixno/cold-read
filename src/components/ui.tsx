import { useState, type ReactNode } from 'react';
import type { Label } from '../types';
import { LABELS, plural } from '../lib/format';

export function LabelBadge({ label, rounds, showCount = true }: { label: Label; rounds?: number; showCount?: boolean }) {
  const l = LABELS[label];
  return (
    <span className={`badge badge-${label}`} title={l.blurb}>
      {l.text}
      {showCount && rounds !== undefined && <span className="badge-n"> · {plural(rounds, 'round')}</span>}
    </span>
  );
}

export function InfoTip({ text }: { text: string }) {
  const [off, setOff] = useState(false); // Esc hides it until focus or the pointer leaves (WCAG 1.4.13)
  return (
    <span className={`tip${off ? ' off' : ''}`} tabIndex={0} role="note" aria-label={text}
      onKeyDown={(e) => { if (e.key === 'Escape') setOff(true); }} onBlur={() => setOff(false)} onMouseLeave={() => setOff(false)}>
      ?<span className="tip-body" aria-hidden="true">{text}</span>
    </span>
  );
}

export function PageHeader({ title, sub, actions }: { title: string; sub?: ReactNode; actions?: ReactNode }) {
  return (
    <header className="page-header">
      <div>
        <h1>{title}</h1>
        {sub && <p className="sub">{sub}</p>}
      </div>
      {actions && <div className="no-print header-actions">{actions}</div>}
    </header>
  );
}

export function Card({ title, children, aside, className = '', ...rest }: { title?: ReactNode; children: ReactNode; aside?: ReactNode; className?: string } & Omit<React.HTMLAttributes<HTMLElement>, 'title'>) {
  return (
    <section className={`card ${className}`} {...rest}>
      {(title || aside) && (
        <div className="card-head">
          {title && <h2>{title}</h2>}
          {aside}
        </div>
      )}
      {children}
    </section>
  );
}

export function Loading({ what = 'data' }: { what?: string }) {
  return (
    <div className="state" role="status" aria-live="polite">
      <p>Loading {what}…</p>
    </div>
  );
}

export function ErrorBox({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div className="state state-error" role="alert">
      <p><strong>Something went wrong.</strong></p>
      <p>{message}</p>
      {onRetry && <button className="btn" onClick={onRetry}>Try again</button>}
    </div>
  );
}

export function Empty({ title, body }: { title: string; body?: string }) {
  return (
    <div className="state state-empty">
      <p><strong>{title}</strong></p>
      {body && <p>{body}</p>}
    </div>
  );
}

export function Bar({ value, max = 1, tone = 'accent', label }: { value: number; max?: number; tone?: 'accent' | 'muted' | 'warn'; label?: string }) {
  const w = Math.max(0, Math.min(100, (value / max) * 100));
  return (
    <div className="bar" role="img" aria-label={label}>
      <div className={`bar-fill bar-${tone}`} style={{ width: `${w}%` }} />
    </div>
  );
}

export function Segmented<T extends string>({
  value, onChange, options, label,
}: { value: T; onChange: (v: T) => void; options: { id: T; label: string }[]; label: string }) {
  return (
    <div className="segmented" role="group" aria-label={label}>{/* pressed buttons, not tabs: there are no tab panels */}
      {options.map((o) => (
        <button
          key={o.id}
          type="button"
          aria-pressed={value === o.id}
          className={value === o.id ? 'seg active' : 'seg'}
          onClick={() => onChange(o.id)}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}
