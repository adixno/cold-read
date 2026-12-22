import { useLayoutEffect, useRef } from 'react';

/**
 * A number a page entrance can count up (lib/entrance.ts countText). Screen readers get the real value as text; the
 * visible digits sit in an aria-hidden box that React never writes children into, so the count can rewrite it freely.
 */
export function Count({ text }: { text: string }) {
  const run = useRef<HTMLSpanElement>(null);
  useLayoutEffect(() => { if (run.current) run.current.textContent = text; }, [text]);
  return <span className="count"><span className="sr-only">{text}</span><span ref={run} className="count-run" aria-hidden="true" data-final={text} /></span>;
}
