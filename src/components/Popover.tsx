import { useEffect, useId, useRef, useState, type ReactNode } from 'react';

export function Popover({ label, children, align = 'right' }: { label: string; children: ReactNode; align?: 'left' | 'right' }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const id = useId();
  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => { if (!ref.current?.contains(e.target as Node)) setOpen(false); };
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => { document.removeEventListener('mousedown', onDown); document.removeEventListener('keydown', onKey); };
  }, [open]);
  return (
    <div className="popover" ref={ref}>
      <button className="btn small-btn" aria-expanded={open} aria-controls={id} onClick={() => setOpen(!open)}>{label}</button>
      {open && <div id={id} className={`popover-panel ${align}`} role="dialog" aria-label={label}>{children}</div>}
    </div>
  );
}
