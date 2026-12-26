'use client';

import { useLayoutEffect } from 'react';
import { useComfort } from './useComfort';

/** Puts the comfort settings on the page itself. GlobalStyle does the rest, for every screen at once. */
export function ComfortSync() {
  const { bigText, contrast, calm } = useComfort();

  useLayoutEffect(() => {
    const page = document.documentElement;
    page.toggleAttribute('data-big-text', bigText);
    page.toggleAttribute('data-contrast', contrast);
    page.toggleAttribute('data-calm', calm);
  }, [bigText, contrast, calm]);

  return null;
}
