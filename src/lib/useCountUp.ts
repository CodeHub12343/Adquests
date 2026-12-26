import { useEffect, useRef, useState } from 'react';
import type { Cents } from './money';
import { prefersReducedMotion } from './reducedMotion';

/** Rolls a money amount up to its new value, 25 cents at a time, like a till. */
export function useCountUp(target: Cents, start: Cents = target): Cents {
  const [shown, setShown] = useState(start);
  const current = useRef(start);

  useEffect(() => {
    const set = (value: Cents) => {
      current.current = value;
      setShown(value);
    };
    if (prefersReducedMotion() || target <= current.current) {
      set(target);
      return;
    }
    const timer = setInterval(() => {
      const next = Math.min(target, current.current + 25);
      set(next);
      if (next >= target) clearInterval(timer);
    }, 45);
    return () => clearInterval(timer);
  }, [target]);

  return shown;
}
