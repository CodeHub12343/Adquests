import type { Table } from '@/lib/csv';
import { feeOn } from '@/features/pricing/bill';
import { sum, formatMoney, shortMoney, type Cents } from '@/lib/money';
import { earnedIn, spentOn, watched } from './money';
import { paidLabels } from './words';
import type { Bill, Business, Campaign, Step } from './types';

export const doneIn = (c: Campaign, step: Step) => sum(c.paid.filter((p) => p.step === step).map((p) => p.people));

export function starsOf(c: Campaign): number | null {
  const stars = c.results?.stars;
  const votes = stars ? sum(stars) : 0;
  return stars && votes ? sum(stars.map((n, i) => n * (5 - i))) / votes : null;
}

/** Whole numbers out of 100. */
export const share = (part: number, whole: number) => (whole ? Math.round((part / whole) * 100) : 0);

/** What each person cost, with our fee, to the nearest cent. */
export const costPerPerson = (c: Campaign): Cents | null => (watched(c) ? Math.round(spentOn(c) / watched(c)) : null);

export type FunnelStep = { name: string; people: number; say: string };

export function funnel(c: Campaign): FunnelStep[] {
  if (!c.results) return [];
  const { started, firstTry } = c.results;
  const names = paidLabels(c.plan.kind);
  const people = { watch: doneIn(c, 'watch'), answer: doneIn(c, 'answer'), rate: doneIn(c, 'rate'), more: doneIn(c, 'more') };
  const n = (v: number) => v.toLocaleString('en-US');
  const later = people.answer - (firstTry ?? 0);
  const steps: FunnelStep[] = [
    { name: 'Started', people: started, say: 'Everyone who pressed play. You don’t pay for this part.' },
    { name: names.watch === 'Watched' ? 'Watched it all' : names.watch, people: people.watch, say: `${n(started - people.watch)} people left before the end.` },
    {
      name: names.answer,
      people: people.answer,
      say: firstTry === null ? 'Everyone here made a choice. There’s no wrong answer.' : `${n(firstTry)} got it right first time.${later > 0 ? ` Another ${n(later)} got there on another go.` : ''}`,
    },
    { name: names.rate, people: people.rate, say: `${share(people.rate, people.answer)} in 100 of the people who answered also left a rating.` },
    { name: names.more, people: people.more, say: 'These people wrote or spoke a full answer.' },
  ];
  return steps.filter((s) => s.people > 0);
}

export const measures = ['People', 'Cost per person', 'Right first time', 'Stars', 'Spent'] as const;
export type Measure = (typeof measures)[number];

export type Row = { id: string; name: string; running: boolean; People: number; 'Cost per person': number; 'Right first time': number | null; Stars: number | null; Spent: Cents };

const rowFor = (c: Campaign, people: number, spent: Cents): Row => ({
  id: c.id,
  name: c.plan.name,
  running: c.status === 'running',
  People: people,
  'Cost per person': Math.round(spent / people),
  'Right first time': c.results?.firstTry == null ? null : share(c.results.firstTry, watched(c)),
  Stars: starsOf(c),
  Spent: spent,
});

/** One row for each campaign people have taken part in. With a month, only what happened in it. */
export function rows(b: Business, month?: string): Row[] {
  if (!month) return b.campaigns.filter((c) => watched(c) > 0).map((c) => rowFor(c, watched(c), spentOn(c)));
  const bill = b.bills.find((x) => x.month === month);
  return (bill?.lines ?? []).flatMap((line) => {
    const c = b.campaigns.find((x) => x.id === line.campaign);
    return c ? [rowFor(c, line.people, line.earned + feeOn(line.earned, bill!.fee))] : [];
  });
}

export const showMeasure = (m: Measure, value: number | null) => {
  if (value === null) return 'Didn’t ask';
  if (m === 'People') return value.toLocaleString('en-US');
  if (m === 'Right first time') return `${value}%`;
  return m === 'Stars' ? value.toFixed(1) : formatMoney(value);
};

const best = (list: Row[], m: Measure, pick: 'most' | 'least') => {
  const asked = list.filter((r) => r[m] !== null);
  return asked.sort((a, b) => (pick === 'most' ? b[m]! - a[m]! : a[m]! - b[m]!))[0];
};

/** One plain sentence about the bars, worked out from the numbers. */
export function lesson(list: Row[], m: Measure, since: string): string {
  const most = best(list, m, 'most');
  const least = best(list, m, 'least');
  if (!most || !least) return 'None of these campaigns asked for this.';
  const only = most === least;
  switch (m) {
    case 'People':
      return `“${most.name}” has reached the most people${most.running ? ', and it’s still going' : ''}.`;
    case 'Cost per person': {
      const loved = best(list, 'Stars', 'least');
      return `“${least.name}” ${only ? `costs ${formatMoney(least[m])} for each person` : 'was cheapest'}${!only && loved === least ? ', but look at its stars before you copy it' : ''}.`;
    }
    case 'Right first time':
      return only ? `${most[m]} in 100 people got “${most.name}” right first time.` : `People understood “${most.name}” best. “${least.name}” went by too fast for a lot of them.`;
    case 'Stars':
      return only ? `“${most.name}” gets ${most.Stars!.toFixed(1)} out of 5.` : `People liked “${most.name}” most, with ${most.Stars!.toFixed(1)} out of 5.`;
    case 'Spent':
      return `You’ve spent ${shortMoney(sum(list.map((r) => r.Spent)))} ${since}, with our fee included.`;
  }
}

/** Totals only. No row is ever about one person. */
export const reportTable = (list: Row[]): Table => [
  ['Campaign', 'People', 'Cost per person', 'Right first time', 'Stars', 'Spent'],
  ...list.map((r) => [r.name, String(r.People), formatMoney(r['Cost per person']), r['Right first time'] === null ? '' : `${r['Right first time']}%`, r.Stars?.toFixed(1) ?? '', formatMoney(r.Spent)]),
];

export function campaignTable(c: Campaign): Table {
  const names = paidLabels(c.plan.kind);
  return [
    ['Part', 'What', 'People', 'Pay', 'Total'],
    ...funnel(c).map((f) => ['How far people got', f.name, String(f.people), '', '']),
    ...c.paid.map((p) => ['What people earned', names[p.step], String(p.people), formatMoney(p.pay), formatMoney(p.people * p.pay)]),
    ['Money', `Our ${c.fee}%`, '', '', formatMoney(spentOn(c) - earnedIn(c))],
    ['Money', 'Spent so far', '', '', formatMoney(spentOn(c))],
    ...(c.results?.sets ?? []).flatMap((s) => s.answers.map((a) => [s.question, a.text, String(a.people), '', ''])),
  ];
}

export const billName = (bill: Bill, current: string, name: string) => (bill.month === current ? `${name}, so far` : name);
