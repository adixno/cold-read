import './board.css';

/** A number that rolls up into place when it changes (design doc §6 micro-interactions, 200 ms; none under reduced motion). */
export function Roll({ value, animate }: { value: number; animate: boolean }) {
  return <span className="cn"><span key={value} className={animate ? 'roll' : undefined}>{value}</span></span>;
}
