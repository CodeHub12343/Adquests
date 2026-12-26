/** Font sizes in rem, so people who set a larger text size in their browser get it. */
export const rem = (px: number) => `${px / 16}rem`;

/**
 * A length that is `full` on the 844px-tall design frame and shrinks evenly to `small`
 * on a 664px-tall screen (an ordinary phone with its browser bars showing).
 */
export const fit = (small: number, full: number) =>
  `clamp(${small}px, calc(${full}px - (844px - 100dvh) * ${((full - small) / 180).toFixed(4)}), ${full}px)`;

/** Divides one CSS length by another. CSS has no unitless division that every browser supports yet. */
export const ratio = (a: string, b: string) => `tan(atan2(${a}, ${b}))`;
