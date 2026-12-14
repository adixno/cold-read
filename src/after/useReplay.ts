import { useCallback, useEffect, useRef, useState } from 'react';

/**
 * Steps through a round's events one by one (design doc §6 Motion: every 600 ms). `current` is the index of the event
 * being shown, -1 before the first. Stops by itself after the last event; `reset` (e.g. the round number) cancels it.
 */
export function useReplay(count: number, reset: unknown, stepMs = 600) {
  const [playing, setPlaying] = useState(false);
  const [current, setCurrent] = useState(-1);
  const timers = useRef<number[]>([]);
  const clear = () => { timers.current.forEach((id) => window.clearTimeout(id)); timers.current = []; };

  const stop = useCallback(() => { clear(); setPlaying(false); }, []);
  const start = useCallback(() => {
    clear();
    setPlaying(true);
    setCurrent(-1);
    for (let k = 0; k < count; k++) timers.current.push(window.setTimeout(() => setCurrent(k), 200 + k * stepMs));
    timers.current.push(window.setTimeout(() => setPlaying(false), 200 + count * stepMs + 400));
  }, [count, stepMs]);

  useEffect(() => { clear(); setPlaying(false); setCurrent(-1); }, [reset]);
  useEffect(() => clear, []);
  return { playing, current, start, stop, toggle: playing ? stop : start };
}
