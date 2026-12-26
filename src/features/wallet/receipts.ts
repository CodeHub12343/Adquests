import { friends } from '@/data/friends';
import type { ArtName } from '@/components/Art';
import { doneLabel } from '@/features/ads/milestones';
import { addDays, dayName, daysBetween, sameMonth, weekday } from '@/lib/dates';
import { sum, type Cents } from '@/lib/money';
import { adOf, earned, type Entry, type Wallet, type Withdrawal } from './ledger';

/** Everything earned in one sitting, shown as one line and one receipt. */
export type Receipt = {
  id: string;
  ref: string;
  name: string;
  art: ArtName;
  amount: Cents;
  at: Date;
  checking: boolean;
  /** A thank-you for bringing a friend, not an ad. */
  bonus: boolean;
  /** Our team put something right. It isn't an ad either. */
  fixed: boolean;
  /** Every step the ad offered. Skipped ones have no amount. */
  lines: { text: string; amount: Cents | null }[];
};

const sitting = (e: Entry) => e.id.slice(0, e.id.lastIndexOf(':'));

/** A short code people can read out to support. The same id always gives the same code. */
export function refFor(id: string, prefix = 'PMN'): string {
  let hash = 7;
  for (const letter of id) hash = (hash * 31 + letter.charCodeAt(0)) >>> 0;
  return `${prefix}-${(hash % 36 ** 5).toString(36).toUpperCase().padStart(5, '0')}`;
}

export function receiptsOf(entries: readonly Entry[]): Receipt[] {
  return [...group(entries)]
    .map(([id, list]) => {
      const { from } = list[0]!;
      const common = {
        id,
        ref: refFor(id),
        amount: sum(list.map((e) => e.amount)),
        at: new Date(list.reduce((latest, e) => (e.at > latest ? e.at : latest), '')),
        checking: list.some((e) => e.checking),
        bonus: 'friend' in from,
        fixed: 'fix' in from,
      };
      if ('fix' in from) return { ...common, name: 'Put right by our team', art: 'gem' as const, lines: [{ text: `About ${from.fix} in our books`, amount: common.amount }] };
      if ('friend' in from) {
        const friend = friends.find((f) => f.id === from.friend);
        const name = friend?.name ?? 'A friend';
        return { ...common, name, art: friend?.art ?? ('moonGreen' as const), lines: [{ text: `${name} finished a first ad`, amount: common.amount }] };
      }
      const paid = new Map(list.map((e) => ['step' in e.from ? e.from.step : '', e.amount]));
      const ad = adOf(from);
      return {
        ...common,
        name: ad?.brand ?? 'An ad that has ended',
        art: ad?.art ?? ('gem' as const),
        lines: ad ? ad.steps.map((m) => ({ text: doneLabel(m), amount: paid.get(m.id) ?? null })) : [{ text: 'Rewards', amount: common.amount }],
      };
    })
    .sort((a, b) => b.at.getTime() - a.at.getTime());
}

function group(entries: readonly Entry[]) {
  const groups = new Map<string, Entry[]>();
  for (const e of entries) groups.set(sitting(e), [...(groups.get(sitting(e)) ?? []), e]);
  return groups;
}

export type Activity = { at: Date } & ({ receipt: Receipt } | { withdrawal: Withdrawal });

export const show = { all: 'All', checking: 'Being checked', out: 'Taken out' } as const;
export type Show = keyof typeof show;

/** Days, newest first. The total beside each day is what was earned, not what was taken out. */
export function activityByDay(wallet: Wallet, filter: Show, now: Date) {
  const receipts = filter === 'out' ? [] : receiptsOf(wallet.entries).filter((r) => filter === 'all' || r.checking);
  const withdrawals = filter === 'checking' ? [] : wallet.withdrawals;
  const all: Activity[] = [...receipts.map((receipt) => ({ at: receipt.at, receipt })), ...withdrawals.map((withdrawal) => ({ at: new Date(withdrawal.askedAt), withdrawal }))];
  all.sort((a, b) => b.at.getTime() - a.at.getTime());

  const days: { day: string; earned: Cents; items: Activity[] }[] = [];
  for (const item of all) {
    const day = dayName(item.at, now);
    let last = days.at(-1);
    if (last?.day !== day) days.push((last = { day, earned: 0, items: [] }));
    last.items.push(item);
    if ('receipt' in item && !item.receipt.checking) last.earned += item.receipt.amount;
  }
  return days;
}

/** What was earned on each of the last seven days, ending today. */
export const lastSevenDays = (entries: readonly Entry[], now: Date) =>
  Array.from({ length: 7 }, (_, i) => {
    const day = addDays(now, i - 6);
    return { name: weekday(day), amount: earned(entries.filter((e) => daysBetween(new Date(e.at), day) === 0)) };
  });

export const earnedThisMonth = (entries: readonly Entry[], now: Date) => earned(entries.filter((e) => sameMonth(new Date(e.at), now)));

export const statusOf = ({ checking, lines }: Receipt) =>
  checking ? 'We’re checking your answers' : lines.some((l) => l.amount === null) ? 'You stopped early and kept this' : 'In your wallet';

/** The short line under a name in the list. */
export function summaryOf({ checking, lines, bonus, fixed }: Receipt): string {
  if (checking) return 'Being checked';
  if (bonus) return 'Friend bonus';
  if (fixed) return 'A correction';
  return `${lines.filter((l) => l.amount !== null).length} of ${lines.length} ${lines.length === 1 ? 'reward' : 'rewards'}`;
}

export const withdrawalStatus = (w: Withdrawal) => (w.returnedAt ? 'Came back to your wallet' : w.arrivedAt ? 'Arrived' : 'On its way');
