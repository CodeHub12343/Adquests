import type { Ad } from '@/data/ads';
import { practiceAnswers } from '@/data/practiceAnswers';
import { sum } from '@/lib/money';

/** The robot on the homepage going through an ad. It only acts one out: nothing here pays anyone. */
export type Watching = {
  ad: number;
  /** Which step it's on. One past the last step means it's been paid. */
  step: number;
  /** What was answered on a question step, by the robot or a visitor. */
  answer: string | null;
  /** The step it's on has just been paid, and it's showing us. */
  paid: boolean;
};

export const from = (ad: number): Watching => ({ ad, step: 0, answer: null, paid: false });

/** Where it starts: partway through its first ad, showing us what it has been paid so far. */
export const start = (ads: readonly Ad[]): Watching => ({ ...from(0), step: Math.max(0, ads[0]!.milestones.length - 2), paid: true });

const stepOf = (now: Watching, ads: readonly Ad[]) => ads[now.ad]!.milestones[now.step];
export const isRight = (now: Watching, ads: readonly Ad[]) => (now.answer === null ? null : now.answer === practiceAnswers[ads[now.ad]!.id]);

/** What it's earned so far. A right answer counts at once. */
export function earned(now: Watching, ads: readonly Ad[]) {
  const done = now.step + (now.paid ? 1 : 0);
  return sum(ads[now.ad]!.milestones.slice(0, done).map((m) => m.reward));
}

/** The next thing that happens if nobody touches anything. */
export function next(now: Watching, ads: readonly Ad[]): Watching {
  const ad = ads[now.ad]!;
  if (now.step >= ad.milestones.length) return from((now.ad + 1) % ads.length);
  if (now.paid) return { ...now, step: now.step + 1, answer: null, paid: false };
  if (stepOf(now, ads)?.kind === 'question') {
    if (now.answer === null) return reply(now, practiceAnswers[ad.id]!, ads);
    if (!isRight(now, ads)) return { ...now, answer: null };
  }
  // The last step goes straight to the full amount.
  return now.step === ad.milestones.length - 1 ? { ...now, step: now.step + 1, answer: null } : { ...now, paid: true };
}

/** Answers its question. A right answer is paid at once. */
export function reply(now: Watching, answer: string, ads: readonly Ad[]): Watching {
  const answered = { ...now, answer };
  return { ...answered, paid: isRight(answered, ads) === true };
}

/** How long it stays, in seconds. */
export function stays(now: Watching, ads: readonly Ad[]) {
  if (now.paid) return 2.4;
  const kind = stepOf(now, ads)?.kind;
  if (kind === 'question') return now.answer === null ? 5 : 2.1;
  return kind === 'watch' ? 3.6 : kind === undefined ? 3.8 : 2.6;
}

/** Two answers to choose from: the right one, and one that isn't. */
export function choices(ad: Ad) {
  if (!ad.question) return [];
  const { options } = ad.question;
  const answerId = practiceAnswers[ad.id];
  const right = options.findIndex((o) => o.id === answerId);
  const other = options[right === 0 ? 1 : right - 1]!;
  return right % 2 ? [options[right]!, other] : [other, options[right]!];
}
