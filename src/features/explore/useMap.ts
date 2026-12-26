import { useCallback, useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import { worlds } from '@/data/worlds';
import { prefersReducedMotion } from '@/lib/reducedMotion';
import { inside, nearest, neighbour } from './map';

/** How far a world moves on screen for each step on the map. */
export const spread = 0.9;

/** Comes back to the same world when someone returns to the map. */
let lastWorld = 0;

/** A map that's dragged around and settles on the closest world. */
export function useMap() {
  const [at, setAt] = useState<{ x: number; y: number }>(worlds[lastWorld]!);
  const now = useRef(at);
  const frame = useRef(0);
  const held = useRef<{ px: number; py: number; x: number; y: number; scale: number; moved: boolean } | null>(null);
  const justDragged = useRef(false);

  const place = (spot: { x: number; y: number }) => {
    now.current = spot;
    lastWorld = nearest(spot);
    setAt(spot);
  };

  const goTo = useCallback((i: number) => {
    cancelAnimationFrame(frame.current);
    const to = worlds[i]!;
    const from = now.current;
    if (prefersReducedMotion()) return place(to);
    const started = performance.now();
    const run = (t: number) => {
      const share = Math.min(1, Math.max(0, (t - started) / 460));
      const eased = 1 - (1 - share) ** 3;
      place({ x: from.x + (to.x - from.x) * eased, y: from.y + (to.y - from.y) * eased });
      if (share < 1) frame.current = requestAnimationFrame(run);
    };
    frame.current = requestAnimationFrame(run);
  }, []);

  useEffect(() => () => cancelAnimationFrame(frame.current), []);

  const handlers = {
    onPointerDown: (e: PointerEvent<HTMLElement>) => {
      cancelAnimationFrame(frame.current);
      justDragged.current = false;
      const box = e.currentTarget.getBoundingClientRect();
      held.current = { px: e.clientX, py: e.clientY, ...now.current, scale: box.width / e.currentTarget.offsetWidth, moved: false };
    },
    onPointerMove: (e: PointerEvent<HTMLElement>) => {
      const h = held.current;
      if (!h) return;
      const dx = (e.clientX - h.px) / h.scale;
      const dy = (e.clientY - h.py) / h.scale;
      if (!h.moved && Math.hypot(dx, dy) > 6) {
        h.moved = true;
        e.currentTarget.setPointerCapture(e.pointerId);
      }
      if (h.moved) place(inside({ x: h.x - dx / spread, y: h.y - dy / spread }));
    },
    onPointerUp: () => letGo(),
    onPointerCancel: () => letGo(),
  };

  const letGo = () => {
    if (!held.current) return;
    // The click that ends a drag mustn't also pick the world under the finger.
    justDragged.current = held.current.moved;
    held.current = null;
    goTo(nearest(now.current));
  };

  const pick = (i: number) => {
    if (justDragged.current) justDragged.current = false;
    else goTo(i);
  };

  const press = (e: KeyboardEvent<HTMLElement>, i: number) => {
    const way = ({ ArrowRight: [1, 0], ArrowLeft: [-1, 0], ArrowDown: [0, 1], ArrowUp: [0, -1] } as const)[e.key as 'ArrowUp'];
    if (!way) return;
    e.preventDefault();
    const to = neighbour(i, way[0], way[1]);
    goTo(to);
    (e.currentTarget.parentElement?.querySelector(`[data-world="${worlds[to]!.id}"]`) as HTMLElement | null)?.focus({ preventScroll: true });
  };

  return { at, index: nearest(at), pick, press, handlers };
}
