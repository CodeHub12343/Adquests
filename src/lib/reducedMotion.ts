/** True when the person asked for less movement, on their device or in our comfort settings. */
export const prefersReducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches || document.documentElement.hasAttribute('data-calm');
