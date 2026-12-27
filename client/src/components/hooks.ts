import { useEffect, useRef } from 'react';
import { useGame } from '../stores/game';

type State = ReturnType<typeof useGame.getState>;

/** Everything that moves every frame shares one loop, however many cooldowns are on screen. */
const jobs = new Set<() => void>(); let raf = 0;
const run = () => { raf = requestAnimationFrame(run); for (const j of jobs) j(); };
/** Runs a callback every frame without re-rendering React. */
export function useFrame(fn: () => void) {
  const f = useRef(fn); f.current = fn;
  useEffect(() => { const job = () => f.current(); jobs.add(job); if (jobs.size === 1) raf = requestAnimationFrame(run); return () => { jobs.delete(job); if (!jobs.size) cancelAnimationFrame(raf); }; }, []);
}

/** Reads a few plain facts from the game. The component only draws again when one of them changes, although the game sends a fresh copy of the character several times a second. */
export function useSteady<T>(pick: (s: State) => T): T {
  const last = useRef<{ key: string; value: T } | null>(null);
  return useGame((s) => { const value = pick(s), key = JSON.stringify(value) ?? ''; if (last.current?.key !== key) last.current = { key, value }; return last.current.value; });
}
