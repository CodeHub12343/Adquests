import { costEach, feeOn, peopleFor } from '@/features/pricing/bill';
import { sum, type Cents } from '@/lib/money';
import type { Bill, Business, Campaign, Pay } from './types';

export const rewardOf = (pay: Pay): Cents => sum(pay);
export const eachCosts = (pay: Pay, fee: number): Cents => costEach(rewardOf(pay), fee);

/**
 * What's set aside when someone starts. Our fee is rounded up on each step, so there's always enough whatever order
 * people finish in. Anything over goes back when they're done.
 */
export const setAside = (pay: readonly Cents[], fee: number): Cents => sum(pay.map((p) => p + Math.ceil((p * fee) / 100)));

export const earnedIn = (c: Campaign): Cents => sum(c.paid.map((p) => p.people * p.pay));
/** What people earned, plus our fee. */
export const spentOn = (c: Campaign): Cents => earnedIn(c) + feeOn(earnedIn(c), c.fee);
export const leftIn = (c: Campaign): Cents => c.budget - spentOn(c) - c.returned;
/** What's left that nobody has been promised. */
export const freeIn = (c: Campaign): Cents => leftIn(c) - c.held.amount;

export const watched = (c: Campaign) => sum(c.paid.filter((p) => p.step === 'watch').map((p) => p.people));

/** How many more people the money covers. A person only starts if they can be paid for every step. */
export const enoughFor = (money: Cents, pay: Pay, fee: number) => (rewardOf(pay) > 0 ? Math.max(0, peopleFor(money, rewardOf(pay), fee)) : 0);

export const readyToSpend = (b: Business): Cents => sum(b.entries.filter((e) => !e.failed && !(e.coming && e.amount > 0)).map((e) => e.amount));

/** Where all the money is. The four parts never overlap. */
export const whereMoneyIs = (b: Business) => ({
  ready: readyToSpend(b),
  campaigns: sum(b.campaigns.map(freeIn)),
  held: sum(b.campaigns.map((c) => c.held.amount)),
  back: sum(b.entries.filter((e) => e.kind === 'refund' && e.coming).map((e) => Math.abs(e.amount))),
});

/** Under 15% of the money is left. */
export const runningLow = (c: Campaign) => c.status === 'running' && c.budget > 0 && leftIn(c) / c.budget < 0.15;

export const billTotal = ({ lines, fee: percent }: Pick<Bill, 'lines' | 'fee'>) => {
  const earned = sum(lines.map((l) => l.earned));
  const fee = feeOn(earned, percent);
  return { earned, fee, total: earned + fee };
};

/** Money typed by a person, like "$1,250.50". Null when it isn't an amount. */
export function readMoney(text: string): Cents | null {
  const clean = text.replace(/[$,\s]/g, '');
  if (!/^\d+(\.\d{1,2})?$|^\.\d{1,2}$/.test(clean)) return null;
  const [dollars = '', cents = ''] = clean.split('.');
  return Number(dollars) * 100 + Number(cents.padEnd(2, '0'));
}
