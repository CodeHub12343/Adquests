import { friendBonus } from '@/data/friends';
import { ranks } from '@/data/ranks';
import type { Cents } from '@/lib/money';
import { feePercent, rewardByLength } from './bill';

/** The numbers the owner can change in the admin center. Everything that states or uses one reads it from here. */
export type Terms = {
  /** Our fee, out of 100. */
  fee: number;
  /** The least someone can take out the first time, and after that. */
  first: Cents;
  later: Cents;
  bonus: Cents;
  /** Suggested pay for each of the six ad lengths. */
  lengths: readonly Cents[];
  /** The score each rank starts at, lowest first, and what a score is made of. */
  scores: readonly number[];
  weights: readonly number[];
};

/** What we start with. The later minimum is a SAMPLE: the plan only says later withdrawals can be smaller. */
export const firstTerms: Terms = {
  fee: feePercent,
  first: 10_000,
  later: 500,
  bonus: friendBonus,
  lengths: rewardByLength.map((r) => r.reward),
  scores: ranks.map((r) => r.score),
  weights: [30, 20, 20, 15, 15],
};
