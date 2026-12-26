import { describe, expect, it } from 'vitest';
import { ads, adsFor } from '@/data/ads';
import { ranks } from '@/data/ranks';
import { maxReward } from './milestones';
import { circles, onHome } from './useAds';
import { whyThisAd } from './why';

describe('ads by rank', () => {
  it('pays new people what the approved first Home shows', () => {
    expect(adsFor('Explorer').filter(circles).map(maxReward)).toEqual([100, 80, 60, 40, 20, 10]);
  });

  it.each([ranks[0], ranks[1]])('keeps $name ads inside its pay range', ({ name, from, to }) => {
    for (const ad of adsFor(name)) {
      expect(maxReward(ad)).toBeGreaterThanOrEqual(from);
      expect(maxReward(ad)).toBeLessThanOrEqual(to);
      expect(ad.milestones).toHaveLength(ad.lowerRewards![name].length);
    }
  });

  it('leaves everyone else on the usual pay', () => {
    expect(adsFor('Silver').filter(circles).map(maxReward)).toEqual([1000, 600, 400, 250, 100, 50]);
  });
});

describe('Home', () => {
  const real = { ...ads[1]!, id: 'real-one', orbitScale: undefined, seconds: 60, real: { video: true, length: 60, wants: 'Everyone, 18 to 99', liked: false } };
  it('gives a business’s ad the place of the sample that’s as long', () => {
    const ann = { rank: 'Silver' as const, interests: [] };
    expect(onHome(adsFor('Silver'), ann)).toHaveLength(6);
    const home = onHome([real, ...adsFor('Silver')], ann);
    expect(home).toHaveLength(6);
    expect(home[0]).toMatchObject({ id: 'real-one', orbitScale: 1 });
    expect(onHome([], ann)).toEqual([]);
  });
});

describe('why this ad', () => {
  const car = ads[0]!;
  it('only claims what the person said', () => {
    expect(whyThisAd(car, { rank: 'Silver', interests: [{ id: 'cars', often: 1, why: '' }] }).short).toBe('You told me you like cars.');
    expect(whyThisAd(car, { rank: 'Explorer', interests: [] }).long).toBe('This one’s a guess, as you haven’t picked cars. You’re Explorer rank, and Orsa wants people in your country.');
  });
});
