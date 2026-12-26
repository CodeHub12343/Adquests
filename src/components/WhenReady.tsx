'use client';

import { useSyncExternalStore, type ReactNode } from 'react';

const never = () => () => {};

/**
 * Waits for the browser before drawing anything personal. Without it, a page opened
 * directly would flash the sample balance before the person's own.
 */
export function WhenReady({ children }: { children: ReactNode }) {
  const ready = useSyncExternalStore(never, () => true, () => false);
  return ready ? children : null;
}
