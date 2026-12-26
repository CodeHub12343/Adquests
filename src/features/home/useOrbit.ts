import { useCallback, useEffect, useRef, useState, type PointerEvent } from 'react';
import { prefersReducedMotion } from '@/lib/reducedMotion';

/**
 * Spins a ring of `count` things, by dragging or by picking one. Angles are in degrees.
 * Pass a `memory` kept outside the component to come back to the same one later.
 */
export function useOrbit(count: number, memory?: { index: number }) {
  const step = 360 / count;
  const [index, setIndex] = useState(memory?.index ?? 0);
  const [angle, setAngle] = useState(-index * step);
  const now = useRef(angle);
  const frame = useRef(0);
  const drag = useRef<{ x: number; from: number; moved: boolean } | null>(null);
  const justDragged = useRef(false);

  const turn = (to: number) => {
    now.current = to;
    setAngle(to);
  };

  const goTo = useCallback(
    (target: number) => {
      cancelAnimationFrame(frame.current);
      const from = now.current;
      const end = -target * step + Math.round((from + target * step) / 360) * 360;
      const next = ((Math.round(-end / step) % count) + count) % count;
      if (memory) memory.index = next;
      setIndex(next);
      if (prefersReducedMotion()) return turn(end);
      const started = performance.now();
      const run = (time: number) => {
        const t = Math.min(1, Math.max(0, (time - started) / 650));
        turn(from + (end - from) * (1 - (1 - t) ** 3));
        if (t < 1) frame.current = requestAnimationFrame(run);
      };
      frame.current = requestAnimationFrame(run);
    },
    [count, step, memory],
  );

  useEffect(() => () => cancelAnimationFrame(frame.current), []);

  const release = () => {
    const held = drag.current;
    drag.current = null;
    if (!held?.moved) return;
    goTo(Math.round(-now.current / step));
    justDragged.current = true;
    setTimeout(() => (justDragged.current = false), 60);
  };

  const handlers = {
    onPointerDown: (e: PointerEvent) => {
      if (e.button !== 0) return;
      cancelAnimationFrame(frame.current);
      drag.current = { x: e.clientX, from: now.current, moved: false };
    },
    onPointerMove: (e: PointerEvent) => {
      const held = drag.current;
      if (!held) return;
      const distance = e.clientX - held.x;
      if (!held.moved && Math.abs(distance) <= 6) return;
      if (!held.moved) e.currentTarget.setPointerCapture(e.pointerId);
      held.moved = true;
      turn(held.from + distance * 0.5);
    },
    onPointerUp: release,
    onPointerCancel: release,
    onPointerLeave: () => !drag.current?.moved && release(),
  };

  /** Ignores the click that ends a drag. */
  const pick = (target: number) => {
    if (!justDragged.current) goTo(target);
  };

  return { index, angle, goTo, pick, handlers };
}
