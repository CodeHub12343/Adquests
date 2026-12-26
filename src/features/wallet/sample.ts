import { ads, findAd } from '@/data/ads';
import { friendBonus } from '@/data/friends';
import { addDays, startOfDay } from '@/lib/dates';
import type { Entry, Wallet } from './ledger';

/** [days ago, ad, how many steps they finished] */
type Sitting = readonly [daysAgo: number, ad: string, steps: number];

const recent: readonly Sitting[] = [
  [0, 'hushtone', 3],
  [1, 'strido', 2],
  [2, 'fizzle', 1],
  [2, 'nubo', 2],
  [3, 'nubo', 3],
  [5, 'hushtone', 3],
  [6, 'strido', 2],
  [9, 'orsa-one', 4],
  [10, 'hushtone', 3],
  [12, 'strido', 2],
  [14, 'fizzle', 1],
  [33, 'orsa-one', 4],
  [35, 'nubo', 3],
  [36, 'strido', 2],
  [38, 'mira-skin', 2],
  [40, 'mira-skin', 2],
  [41, 'fizzle', 1],
];

const enoughForMore: readonly Sitting[] = [
  [1, 'orsa-one', 4],
  [3, 'orsa-one', 4],
  [4, 'orsa-one', 4],
  [5, 'orsa-one', 4],
  [4, 'hushtone', 3],
  [6, 'hushtone', 3],
];

/** Spread through the day, but never later than now. */
const moment = (now: Date, daysAgo: number, order: number) => {
  const day = startOfDay(addDays(now, -daysAgo)).getTime();
  const time = daysAgo ? day + (18 - (order % 8)) * 3_600_000 : Math.max(day, now.getTime() - (order + 1) * 1_500_000);
  return new Date(time).toISOString();
};

const rewards = (now: Date, name: string, sittings: readonly Sitting[]): Entry[] =>
  sittings.flatMap(([daysAgo, id, steps], order) =>
    (findAd(id) ?? ads[0]!).milestones.slice(0, steps).map((m) => ({ id: `${name}-${order}:${m.id}`, amount: m.reward, at: moment(now, daysAgo, order), from: { ad: id, step: m.id } })),
  );

const bonus = (now: Date, friend: string, daysAgo: number): Entry => ({ id: `sample-friend-${friend}:bonus`, amount: friendBonus, at: moment(now, daysAgo, 0), from: { friend } });

/** Rewards that came with the sample person start with this, so they aren't scored a second time. */
export const isSampleEntry = (e: Entry) => e.id.startsWith('sample-');

/**
 * SAMPLE: someone who has been here a while, with every cent of the balance explained by a receipt.
 * `almost` has $64.50, as in the approved design. `ready` has $112.50.
 */
export function sampleWallet(kind: 'almost' | 'ready', now: Date): Wallet {
  const entries = [...rewards(now, 'sample', recent), bonus(now, 'leo', 8), bonus(now, 'mina', 34)];
  const checking = rewards(now, 'sample-check', [[0, 'orsa-one', 2]]).map((e) => ({ ...e, checking: true }));
  return {
    entries: [...entries, ...(kind === 'ready' ? rewards(now, 'sample-more', enoughForMore) : checking)],
    withdrawals: [],
    accounts: [
      { id: '00000000-0000-4000-8000-0000000000b1', kind: 'bank', last4: '4821' },
      { id: '00000000-0000-4000-8000-0000000000c1', kind: 'card', last4: '0077' },
    ],
  };
}
