import { useEffect } from 'react';

const quiet = 20_000;

/** Runs `look` when someone comes back to this page, and `leave` just before it's hidden or closed. */
export function useOnReturn(look: () => void, leave?: () => void) {
  useEffect(() => {
    let last = Date.now();
    const back = () => {
      if (document.hidden) return leave?.();
      if (Date.now() - last < quiet) return;
      last = Date.now();
      look();
    };
    // The Back button can bring a page back exactly as it was, even after signing out.
    const shown = (e: PageTransitionEvent) => e.persisted && look();
    const hide = () => leave?.();
    document.addEventListener('visibilitychange', back);
    window.addEventListener('focus', back);
    window.addEventListener('pageshow', shown);
    window.addEventListener('pagehide', hide);
    return () => {
      document.removeEventListener('visibilitychange', back);
      window.removeEventListener('focus', back);
      window.removeEventListener('pageshow', shown);
      window.removeEventListener('pagehide', hide);
    };
  }, [look, leave]);
}
