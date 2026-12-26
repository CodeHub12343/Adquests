import { rankAfter, type Rank } from '@/data/ranks';
import type { Terms } from '@/features/pricing/terms';
import { adOf, type Entry } from '@/features/wallet/ledger';
import { isSampleEntry } from '@/features/wallet/sample';

/** The five things that make up a score. The most each can add is in the terms. */
export const parts = [
  { id: 'finishing', name: 'Finishing what you start' },
  { id: 'facts', name: 'Getting the facts right' },
  { id: 'thought', name: 'Thoughtful answers' },
  { id: 'real', name: 'Being the real you' },
  { id: 'skills', name: 'Skills, if you want' },
] as const;

/** Each part with the most it can add. */
export const partsWith = (weights: readonly number[]) => parts.map((p, i) => ({ ...p, most: weights[i]! }));

export type PartId = (typeof parts)[number]['id'];
export type Points = Record<PartId, number>;

export const pointsPerSkill = 3;

/** Having an account counts for all but the last point. Checking an ID adds that one. */
export const newcomer: Points = { finishing: 0, facts: 0, thought: 0, real: 14, skills: 0 };

export type Scored = { points: Points; idChecked: boolean };

/**
 * SAMPLE: one point for each finished ad, right answer and opinion. The real sums are still to be agreed.
 * Low ratings count the same as high ones, and stopping early never takes a point away.
 */
export function scoreOf({ points, idChecked }: Scored, entries: readonly Entry[], { weights }: Pick<Terms, 'weights'>) {
  const steps = entries.flatMap((e) => (isSampleEntry(e) || e.checking || !('ad' in e.from) ? [] : [{ ad: adOf(e.from), step: e.from.step }]));
  const count = (kind: string) => steps.filter(({ ad, step }) => ad?.steps.find((m) => m.id === step)?.kind === kind).length;
  const extra: Points = {
    finishing: steps.filter(({ ad, step }) => ad?.steps.at(-1)?.id === step).length,
    facts: count('question'),
    thought: count('rate') + count('more'),
    real: idChecked ? 1 : 0,
    skills: 0,
  };
  const scored = partsWith(weights).map((p) => ({ ...p, points: Math.min(p.most, points[p.id] + extra[p.id]) }));
  return { parts: scored, total: scored.reduce((sum, p) => sum + p.points, 0), skills: Math.floor(points.skills / pointsPerSkill) };
}

/** The next rank up, if the score has opened it. Ranks are reached one at a time and never taken away. */
export function rankReady(rank: Rank, { total, skills }: { total: number; skills: number }, { scores }: Pick<Terms, 'scores'>): Rank | null {
  const next = rankAfter(rank, scores);
  return next && total >= next.score && skills >= next.skills ? next.name : null;
}
