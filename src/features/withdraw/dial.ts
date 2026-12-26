import type { Cents } from '@/lib/money';

/** How much one mark on the dial is worth. Bigger balances get bigger steps, so the dial never takes forever to turn. */
export const stepFor = (least: Cents, most: Cents): Cents => (most - least <= 2500 ? 50 : most - least <= 10_000 ? 100 : 500);

export const within = (value: number, least: Cents, most: Cents) => Math.min(most, Math.max(least, value));

/** Settles on the nearest mark. The top end is always the whole balance, even when that isn't a round number. */
export function snap(value: number, least: Cents, most: Cents): Cents {
  const step = stepFor(least, most);
  const mark = least + Math.round((value - least) / step) * step;
  return mark > most || most - value < value - mark || most - value < step / 4 ? most : Math.max(least, mark);
}

/** The next mark up or down, for the arrow keys. */
export function nudge(value: Cents, by: 1 | -1, least: Cents, most: Cents): Cents {
  const step = stepFor(least, most);
  const place = (value - least) / step;
  const next = by > 0 ? Math.floor(place) + 1 : Math.ceil(place) - 1;
  return within(least + next * step, least, most);
}
