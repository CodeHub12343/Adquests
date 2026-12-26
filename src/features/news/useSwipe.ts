import { useRef, useState, type MouseEvent, type PointerEvent } from 'react';

/** How far a card has to be pulled before letting go clears it. */
const enough = 110;

/** Pulls something sideways. Letting go early puts it back. */
export function useSwipe(onAway: () => void) {
  const [pull, setPull] = useState(0);
  const from = useRef<{ x: number; moved: boolean } | null>(null);
  const justMoved = useRef(false);

  const letGo = () => {
    if (!from.current) return;
    justMoved.current = from.current.moved;
    from.current = null;
    if (Math.abs(pull) > enough) onAway();
    else setPull(0);
  };

  return {
    pull,
    handlers: {
      onPointerDown: (e: PointerEvent) => {
        justMoved.current = false;
        from.current = { x: e.clientX, moved: false };
      },
      onPointerMove: (e: PointerEvent<HTMLElement>) => {
        const start = from.current;
        if (!start) return;
        const by = e.clientX - start.x;
        if (!start.moved && Math.abs(by) > 8) {
          start.moved = true;
          e.currentTarget.setPointerCapture(e.pointerId);
        }
        if (start.moved) setPull(by);
      },
      onPointerUp: letGo,
      onPointerCancel: letGo,
      /** The click that ends a swipe mustn't open the card. */
      onClickCapture: (e: MouseEvent) => {
        if (!justMoved.current) return;
        justMoved.current = false;
        e.preventDefault();
        e.stopPropagation();
      },
    },
  };
}
