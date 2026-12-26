const whole = (v: number) => Math.round(v).toLocaleString('en-US');

/** How each kind of number is written. These are totals for reading, not money that moves. */
const inPlace = {
  whole,
  dollars: (v: number) => `$${whole(v)}`,
  cents: (v: number) => `$${v.toFixed(2)}`,
  percent: (v: number) => `${Number(v.toFixed(1))}%`,
  tenths: (v: number) => String(Number(v.toFixed(1))),
};

export type Format = keyof typeof inPlace;
/** `weeks` ends with this week. A week is null when there was nothing to count, or when we only know today's. */
export type Counted = { name: string; show: Format; say: string; weeks: (number | null)[] };
export type NumberGroup = { name: string; list: Counted[] };

export const written = (n: Pick<Counted, 'show'>, v: number | null) => (v === null ? 'Not yet' : inPlace[n.show](v));

const wobble = [0, 0.3, -0.2, 0.5, 0.1, -0.4, 0.3, 0.6, -0.3, 0.2, -0.1, 0];
/** SAMPLE: twelve weeks that start and end where the number did. */
const between = (from: number, to: number) => wobble.map((w, i) => from + ((to - from) * i) / 11 + w * (to - from) * 0.32);


/** SAMPLE: the sixteen numbers the company watches. The real ones come from `server/numbers.ts`. */
export const numbers: NumberGroup[] = [
  {
    name: 'People',
    list: [
      { name: 'Signed up', weeks: between(41_200, 61_400), show: 'whole', say: 'Everyone who’s ever made an account.' },
      { name: 'Took part this month', weeks: between(30_100, 48_200), show: 'whole', say: 'People who finished at least one ad.' },
      { name: 'What a typical person earns', weeks: between(11.4, 14.2), show: 'cents', say: 'Half of the people taking part earn less than this in a month. Use this number in our own ads, never the $100 one.' },
      { name: 'Finish the questions', weeks: between(71, 78), show: 'percent', say: 'Of everyone who watches to the end.' },
      { name: 'Days to the first withdrawal', weeks: between(41, 34), show: 'whole', say: 'From joining to reaching $100. Lower is better.' },
    ],
  },
  {
    name: 'Businesses',
    list: [
      { name: 'Running ads now', weeks: between(88, 126), show: 'whole', say: 'Businesses with at least one live campaign.' },
      { name: 'Campaigns with money in', weeks: between(140, 214), show: 'whole', say: 'What people can choose from today.' },
      { name: 'Rewards still to be earned', weeks: between(361_000, 550_584), show: 'dollars', say: 'If this falls, people run out of ads to watch.' },
      { name: 'Come back for another', weeks: between(52, 61), show: 'percent', say: 'Businesses that start a second campaign within 90 days.' },
      { name: 'Average campaign', weeks: between(4120, 5460), show: 'dollars', say: 'What a business spends on one campaign, with our fee.' },
      { name: 'Ads watched and checked', weeks: between(61_000, 98_400), show: 'whole', say: 'Watched to the end this week, by a real person.' },
    ],
  },
  {
    name: 'Money',
    list: [
      { name: 'We earned this month', weeks: between(36_900, 58_420), show: 'dollars', say: 'Our fee, before card fees, AI, video and staff.' },
      { name: 'Left after those costs', weeks: between(33, 41), show: 'percent', say: 'What we keep out of every dollar of fees.' },
      { name: 'Payouts that arrive', weeks: between(97.8, 99.2), show: 'percent', say: 'First time, without being sent back.' },
      { name: 'Lost to fraud', weeks: between(1.4, 0.6), show: 'percent', say: 'Of all rewards paid. Lower is better.' },
      { name: 'Hours to answer a message', weeks: between(9.1, 5.2), show: 'tenths', say: 'Until a person replies, on a normal day.' },
    ],
  },
];

export const weekName = (i: number) => (i === 11 ? 'This week' : i === 10 ? '1 week ago' : `${11 - i} weeks ago`);
