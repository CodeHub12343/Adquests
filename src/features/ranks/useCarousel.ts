import { useEffect, useRef, useState, type PointerEvent } from 'react';
import { prefersReducedMotion } from '@/lib/reducedMotion';

/** A row of things dragged or tapped into the middle. `at` is which one is in the middle, with parts between. */
export function useCarousel(count: number, start: number, spacing: number) {
  const [at, setAt] = useState(start);
  const frame = useRef(0);
  const grab = useRef<{ x: number; at: number } | null>(null);
  const last = count - 1;
  const index = Math.min(last, Math.max(0, Math.round(at)));

  useEffect(() => () => cancelAnimationFrame(frame.current), []);

  const goTo = (end: number) => {
    cancelAnimationFrame(frame.current);
    if (prefersReducedMotion()) {
      setAt(end);
      return;
    }
    const began = performance.now();
    const run = (time: number) => {
      const passed = Math.min(1, Math.max(0, (time - began) / 480));
      setAt(at + (end - at) * (1 - (1 - passed) ** 3));
      if (passed < 1) frame.current = requestAnimationFrame(run);
    };
    frame.current = requestAnimationFrame(run);
  };

  const release = () => {
    if (!grab.current) return;
    const from = grab.current.at;
    grab.current = null;
    const moved = at - from;
    // A short flick still moves on by one.
    const flicked = Math.abs(moved) > 0.18 && Math.round(at) === Math.round(from);
    goTo(Math.min(last, Math.max(0, flicked ? Math.round(from) + Math.sign(moved) : Math.round(at))));
  };

  return {
    at,
    index,
    goTo,
    handlers: {
      onPointerDown: (e: PointerEvent<HTMLElement>) => {
        cancelAnimationFrame(frame.current);
        grab.current = { x: e.clientX, at };
        e.currentTarget.setPointerCapture(e.pointerId);
      },
      onPointerMove: (e: PointerEvent) => {
        if (grab.current) setAt(Math.min(last + 0.3, Math.max(-0.3, grab.current.at - (e.clientX - grab.current.x) / spacing)));
      },
      onPointerUp: release,
      onPointerCancel: release,
    },
  };
}
