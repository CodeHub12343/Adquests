import { useMemo } from 'react';
import { adsFor, type Ad } from '@/data/ads';
import { useStanding } from '@/features/account/money';
import { useMember } from '@/features/account/useMember';
import { lengths } from '@/features/business/types';
import { matched } from './matching';

/** Every ad this person can open: ones businesses are paying for, then SAMPLE ones while there's sample money behind them. */
export function useAds(): Ad[] {
  const { rank } = useMember();
  const { offers, dry } = useStanding();
  return useMemo(() => [...offers, ...adsFor(rank).filter((a) => !dry.includes(a.id))], [rank, offers, dry]);
}

export type HomeAd = Ad & { orbitScale: number };

/** SAMPLE ads with a place in the design's circle. */
export const circles = (ad: Ad): ad is HomeAd => ad.orbitScale !== undefined;

/** The ones that circle the balance on Home, at most one for each length. A business's ad takes the sample's place. */
export function onHome(ads: readonly Ad[], member: Parameters<typeof matched>[1]): HomeAd[] {
  const best = matched(ads, member);
  return lengths.toReversed().flatMap((seconds) => {
    const ad = best.find((a) => a.real && a.seconds === seconds) ?? ads.find((a) => circles(a) && a.seconds === seconds);
    return ad ? [{ ...ad, orbitScale: ad.orbitScale ?? 1 }] : [];
  });
}

/** One ad, at the pay this person's rank gets. There's nothing when it has ended, or was never for them. */
export function useAd(id: string): Ad | undefined {
  const { rank } = useMember();
  const { offers } = useStanding();
  return offers.find((a) => a.id === id) ?? adsFor(rank).find((a) => a.id === id);
}

/** Where "Next ad" goes from this one. With nothing else open, that's Home. */
export function useNextAd(id: string): string {
  const { today } = useStanding();
  const open = useAds().filter((a) => a.id === id || !today.includes(a.id));
  const next = open[(open.findIndex((a) => a.id === id) + 1) % open.length];
  return next && next.id !== id ? `/app/advertisements/${next.id}` : '/app/dashboard';
}
