import type { Cents } from '@/lib/money';

/** SAMPLE: what the last few ads before a first withdrawal paid. */
const paid: readonly Cents[] = [1000, 1000, 400, 1000, 1000, 600, 400];

/** Where the example starts, so that finishing every ad above lands exactly on the first withdrawal. */
export const startAt = (first: Cents): Cents => Math.max(0, first - paid.reduce((a, b) => a + b, 0));

/** What finishing one more ad pays. It never goes past the line. */
export const nextPay = (have: Cents, count: number, first: Cents): Cents => Math.min(first - have, paid[count % paid.length]!);

/** How many of the `most` coins are on the pile. */
export const coinsFor = (have: Cents, first: Cents, most: number) => (first > 0 ? Math.floor((have / first) * most) : most);
