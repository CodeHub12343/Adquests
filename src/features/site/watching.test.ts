import { describe, expect, it } from 'vitest';
import { ads as all } from '@/data/ads';
import { practiceAnswers } from '@/data/practiceAnswers';
import { maxReward } from '@/features/ads/milestones';
import { circles } from '@/features/ads/useAds';
import { choices, earned, from, isRight, next, reply, start, stays } from './watching';

const ads = all.filter(circles);

describe('the robot watching an ad', () => {
  it('goes through every step, earns exactly what the ad pays, then moves to the next ad', () => {
    ads.forEach((ad, i) => {
      let now = from(i);
      expect(earned(now, ads)).toBe(0);
      let turns = 0;
      while (now.step < ad.milestones.length && turns++ < 20) now = next(now, ads);
      expect(earned(now, ads)).toBe(maxReward(ad));
      expect(next(now, ads)).toEqual(from((i + 1) % ads.length));
    });
  });

  it('gives another go after a wrong answer, and pays nothing for it', () => {
    const i = ads.findIndex((a) => a.question);
    const step = ads[i]!.milestones.findIndex((m) => m.kind === 'question');
    const wrong = choices(ads[i]!).find((o) => o.id !== practiceAnswers[ads[i]!.id])!;
    const asked = { ...from(i), step };
    const missed = reply(asked, wrong.id, ads);
    expect(isRight(missed, ads)).toBe(false);
    expect(earned(missed, ads)).toBe(earned(asked, ads));
    expect(next(missed, ads)).toEqual(asked);
  });

  it('pays a right answer at once, and only once', () => {
    const i = ads.findIndex((a) => a.question);
    const step = ads[i]!.milestones.findIndex((m) => m.kind === 'question');
    const asked = { ...from(i), step };
    const right = reply(asked, practiceAnswers[ads[i]!.id]!, ads);
    expect(earned(right, ads) - earned(asked, ads)).toBe(ads[i]!.milestones[step]!.reward);
    expect(earned(next(right, ads), ads)).toBe(earned(right, ads));
  });

  it('starts by showing what it was paid, with more still to earn', () => {
    const now = start(ads);
    expect(now.paid).toBe(true);
    expect(earned(now, ads)).toBe(600);
    expect(earned(now, ads)).toBeLessThan(maxReward(ads[0]!));
  });

  it('always offers the right answer and one other', () => {
    ads.filter((a) => a.question).forEach((ad) => {
      const ids = choices(ad).map((o) => o.id);
      expect(new Set(ids).size).toBe(2);
      expect(ids).toContain(practiceAnswers[ad.id]);
    });
  });

  it('leaves enough time to read and answer', () => {
    ads.forEach((ad, i) => ad.milestones.forEach((_, step) => expect(stays({ ...from(i), step }, ads)).toBeGreaterThan(2)));
  });
});
