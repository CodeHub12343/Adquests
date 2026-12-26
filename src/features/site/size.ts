import { rem } from '@/theme';

/** Below this width the website stacks into one column. It measures the page, not the window. */
export const narrow = '@container site (max-width: 900px)';

/** A length that grows with the page: `share` percent of its width, never less than `min` or more than `max`. */
export const wide = (min: number, share: number, max: number) => `clamp(${min}px, ${share}cqw, ${max}px)`;

/** The same for words. It also follows the browser's text size and the "bigger text" setting. */
export const type = (min: number, share: number, max: number) => `clamp(${rem(min)}, calc(${share}cqw * var(--bigger, 1)), ${rem(max)})`;

/** `type` for a number that has to stay on one line: past `letters` long, it gets smaller to fit. */
export const typeToFit = (text: string, letters: number, min: number, share: number, max: number) => {
  const by = Math.min(1, letters / text.length);
  return type(min * by, share * by, max * by);
};
