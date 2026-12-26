import { countryList } from '@/data/countries';
import { rewardByLength } from '@/features/pricing/bill';
import { firstTerms, type Terms } from '@/features/pricing/terms';
import { addDays, toDay } from '@/lib/dates';
import { sum } from '@/lib/money';
import type { Admin, Proposal, RulePart, Rules } from './types';

/** The rules the rest of the app runs on today. */
export const firstRules: Rules = {
  ...firstTerms,
  scores: [...firstTerms.scores],
  weights: [...firstTerms.weights],
  lengths: [...firstTerms.lengths],
  discount: null,
  countries: countryList.filter((c) => c.open).map((c) => c.name),
  age: 18,
  room: null,
};

export const partFields: Record<RulePart, (keyof Rules)[]> = {
  ranks: ['scores', 'weights'],
  prices: ['fee', 'lengths', 'first', 'later', 'bonus', 'discount'],
  platform: ['countries', 'age', 'room'],
};

/** The rules on a given day: where we started, plus every agreed change that has begun, in the order they were agreed. */
export function rulesOn(a: Admin, now: Date): Rules {
  const today = toDay(now);
  return a.proposals
    .filter((p) => p.kind === 'rules' && p.agreed && p.starts <= today)
    .sort((x, y) => (x.agreed!.at < y.agreed!.at ? -1 : 1))
    .reduce<Rules>((rules, p) => (p.kind === 'rules' ? { ...rules, ...p.set } : rules), { ...a.rules, room: a.rules.room ?? null });
}

/** The part of the rules the rest of the app works from. */
export const termsOf = ({ fee, first, later, bonus, lengths, scores, weights }: Rules): Terms => ({ fee, first, later, bonus, lengths, scores, weights });

/** What's different from the rules as they are now. */
export function changesIn(part: RulePart, draft: Rules, now: Rules): Partial<Rules> {
  return Object.fromEntries(partFields[part].filter((f) => JSON.stringify(draft[f]) !== JSON.stringify(now[f])).map((f) => [f, draft[f]]));
}

const lengthNames = rewardByLength.map((r) => r.seconds);
/** The first length that doesn't pay more than the one before it, or -1. */
export const lengthOutOfOrder = (lengths: readonly number[]) => lengths.findIndex((v, i) => i > 0 && v <= lengths[i - 1]!);

/** Why these rules can't be used, in words, or null when they're fine. */
export function ruleProblem(r: Rules): string | null {
  const total = sum(r.weights);
  if (r.weights.some((w) => w < 0) || total !== 100) return `The five parts add up to ${total}. ${total > 100 ? `Take ${total - 100} off.` : `Add ${100 - total} more.`}`;
  if (r.scores[0] !== 0 || r.scores.some((s, i) => s > 100 || (i > 0 && s <= r.scores[i - 1]!))) return 'Each rank has to start higher than the one before.';
  const late = lengthOutOfOrder(r.lengths);
  if (late > 0) return `${lengthNames[late]} seconds should pay more than ${lengthNames[late - 1]}.`;
  if (r.fee < 10 || r.fee > 40) return 'The fee has to be between 10% and 40%.';
  if (r.later > r.first) return 'Later withdrawals can’t need more than the first one.';
  if (!r.countries.length) return 'You’d be closed everywhere.';
  if (r.age < 18) return 'It can’t go below 18.';
  if (r.room !== null && (r.room < 10 || r.room > 1_000_000)) return 'Room for at least 10 people, or no limit.';
  return null;
}

/** People are told before a change, so the soonest it can start is the next Monday that's at least three days off. */
export function nextMonday(now: Date): string {
  let day = addDays(now, 3);
  while (day.getDay() !== 1) day = addDays(day, 1);
  return toDay(day);
}

export const waitingOn = (a: Admin, part: RulePart): Extract<Proposal, { kind: 'rules' }> | undefined =>
  a.proposals.find((p): p is Extract<Proposal, { kind: 'rules' }> => p.kind === 'rules' && p.part === part && !p.agreed);

/** Agreed, but its day hasn't come. */
export const comingUp = (a: Admin, part: RulePart, now: Date) =>
  a.proposals.find((p): p is Extract<Proposal, { kind: 'rules' }> => p.kind === 'rules' && p.part === part && !!p.agreed && p.starts > toDay(now));

/** Six steps from the normal fee down to 10%. */
export const discountSteps = (fee: number) => Array.from({ length: 6 }, (_, i) => Math.round(Math.max(10, fee - ((fee - 10) * i) / 5)));
