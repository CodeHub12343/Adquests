import type { Ad } from '@/data/ads';
import type { Member } from '@/features/account/useMember';
import { maxReward } from './milestones';

/** How well an ad suits someone. A topic they never mentioned sits between "sometimes" and "hardly ever". */
const fit = (ad: Ad, { interests }: Pick<Member, 'interests'>) => {
  const often = interests.find((i) => i.id === ad.topic)?.often;
  return often === undefined ? 0.5 : often;
};

/** Ads a business is paying for come first, in the order the server matched them. Then the best fit, then the highest pay. */
export const matched = (ads: readonly Ad[], member: Pick<Member, 'interests'>): Ad[] => [...ads].sort((a, b) => Number(!!b.real) - Number(!!a.real) || (a.real ? 0 : fit(b, member) - fit(a, member) || maxReward(b) - maxReward(a)));

export const highestPay = (ads: readonly Ad[]): Ad[] => [...ads].sort((a, b) => maxReward(b) - maxReward(a) || a.seconds - b.seconds);
export const shortest = (ads: readonly Ad[]): Ad[] => [...ads].sort((a, b) => a.seconds - b.seconds || maxReward(b) - maxReward(a));
