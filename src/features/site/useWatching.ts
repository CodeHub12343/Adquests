'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { artAddress, type ArtName } from '@/components/Art';
import { ads as allAds } from '@/data/ads';
import { circles } from '@/features/ads/useAds';
import { useComfort } from '@/features/comfort/useComfort';
import type { Screen } from '@/features/robot/phone';
import { formatMoney } from '@/lib/money';
import { prefersReducedMotion } from '@/lib/reducedMotion';
import { palette } from '@/theme/tokens';
import { earned, from, isRight, next, reply, start, stays, type Watching } from './watching';

/** Behind the product while it's on the phone. */
const paints: Partial<Record<ArtName, string>> = {
  car: palette.sky,
  device: palette.coral,
  phones: palette.shell,
  shoe: palette.slate,
  bottle: palette.lilac,
  can: palette.brick,
};

export const ads = allAds.filter(circles);
export const byLength = ads.map((ad, index) => ({ seconds: ad.seconds, index })).sort((a, b) => a.seconds - b.seconds);
const kinds = { watch: 'watch', question: 'ask', rate: 'rate', more: 'write' } as const;

/** Moves the robot through one ad after another. Put `space` on the box it's in, so it only runs while someone can see it. */
export function useWatching() {
  const [now, setNow] = useState<Watching>(() => start(ads));
  const [seen, setSeen] = useState(false);
  const { calm } = useComfort();
  const space = useRef<HTMLDivElement>(null);

  const ad = ads[now.ad]!;
  const doing = ad.milestones[now.step]?.kind;
  const right = isRight(now, ads);
  const money = earned(now, ads);

  useEffect(() => {
    const watch = new IntersectionObserver(([entry]) => setSeen(entry?.isIntersecting ?? false), { threshold: 0.3 });
    watch.observe(space.current!);
    return () => watch.disconnect();
  }, []);

  useEffect(() => {
    // With less movement it waits at each question until someone answers.
    if (!seen || (prefersReducedMotion() && ((doing === 'question' && now.answer === null) || doing === undefined))) return;
    let timer: ReturnType<typeof setTimeout>;
    const wait = (seconds: number) => {
      timer = setTimeout(() => {
        // Never take a question away from someone who's about to answer it.
        const busy = document.hidden || (doing === 'question' && now.answer === null && space.current?.querySelector('[data-answers]')?.matches(':hover, :focus-within'));
        if (busy) wait(1);
        else setNow(next(now, ads));
      }, seconds * 1000);
    };
    wait(stays(now, ads));
    return () => clearTimeout(timer);
  }, [now, seen, doing, calm]);

  const paid = now.paid || doing === undefined;
  const wrong = right === false;
  const screen = useMemo<Screen>(
    () => ({
      step: `${now.ad}-${now.step}-${now.answer}-${paid}`,
      kind: paid ? 'paid' : kinds[doing!],
      picture: artAddress(ad.art),
      fill: paints[ad.art] ?? palette.raised,
      words: paid ? formatMoney(money) : `${ad.seconds}s`,
      parts: ad.milestones.length,
      done: now.step + (now.paid ? 1 : 0),
      wrong,
    }),
    [ad, doing, money, now, paid, wrong],
  );

  const another = useCallback(() => setNow((n) => from((n.ad + 1) % ads.length)), []);
  const answer = useCallback((id: string) => setNow((n) => reply(n, id, ads)), []);
  const pick = useCallback((index: number) => setNow(from(index)), []);

  return { space, now, ad, doing, right, wrong, paid, money, screen, answer, another, pick };
}
