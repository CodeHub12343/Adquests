import { feeOn } from '@/features/pricing/bill';
import { toDay, toMonth } from '@/lib/dates';
import { newId } from '@/lib/newId';
import { sum, type Cents } from '@/lib/money';
import { find, keepUp } from './actions';
import { earnedIn, freeIn } from './money';
import type { AnswerSet, Asked, Business, Campaign, Question, Results, Step } from './types';

/** What people do changes a business's records. Like the changes a business makes itself, each of these gives back new ones. */

const swap = (b: Business, id: string, change: (c: Campaign) => Campaign): Business => ({ ...b, campaigns: b.campaigns.map((c) => (c.id === id ? change(c) : c)) });

const nothingYet = (questions: readonly Question[]): Results => ({
  started: 0,
  firstTry: questions.some((q) => q.kind === 'fact') ? 0 : null,
  stars: questions.some((q) => q.kind === 'stars') ? [0, 0, 0, 0, 0] : null,
  sets: [],
});

/** Someone started, so everything they could earn is promised to them. */
export const begin = (b: Business, id: string, amount: Cents): Business =>
  swap(b, id, (c) => {
    const results = c.results ?? nothingYet(c.plan.questions);
    return { ...c, held: { people: c.held.people + 1, amount: c.held.amount + amount }, results: { ...results, started: results.started + 1 } };
  });

/** Our fee on one more reward. It's the difference between two totals, so it always adds up to the fee on the whole campaign. */
export const nextFee = (c: Campaign, reward: Cents): Cents => feeOn(earnedIn(c) + reward, c.fee) - feeOn(earnedIn(c), c.fee);

const mostDays = 7;

function countDay(days: Business['days'], now: Date): Business['days'] {
  const today = toDay(now);
  const known = days.some((d) => d.day === today);
  return (known ? days.map((d) => (d.day === today ? { ...d, people: d.people + 1 } : d)) : [...days, { day: today, people: 1 }]).slice(-mostDays);
}

function onBill(b: Business, c: Campaign, step: Step, reward: Cents, now: Date): Business['bills'] {
  const month = toMonth(now);
  const watched = step === 'watch' ? 1 : 0;
  const bill = b.bills.find((x) => x.month === month && x.fee === c.fee) ?? { number: `PMN-${month.slice(2).replace('-', '')}${newId().slice(0, 4).toUpperCase()}`, month, fee: c.fee, lines: [] };
  const known = bill.lines.some((l) => l.campaign === c.id);
  const lines = known
    ? bill.lines.map((l) => (l.campaign === c.id ? { ...l, name: c.plan.name, people: l.people + watched, earned: l.earned + reward } : l))
    : [...bill.lines, { campaign: c.id, name: c.plan.name, people: watched, earned: reward }];
  return [{ ...bill, lines }, ...b.bills.filter((x) => x !== bill && x.number !== bill.number)];
}

/** One step paid for. `held` is what had been promised for it. */
export function earn(b: Business, id: string, step: Step, reward: Cents, held: Cents, now: Date): Business {
  const c = find(b, id)!;
  const known = c.paid.some((p) => p.step === step && p.pay === reward);
  const paid = known ? c.paid.map((p) => (p.step === step && p.pay === reward ? { ...p, people: p.people + 1 } : p)) : [...c.paid, { step, pay: reward, people: 1 }];
  const next = swap(b, id, (was) => ({ ...was, paid, held: { ...was.held, amount: was.held.amount - held } }));
  return { ...next, bills: onBill(b, c, step, reward, now), ...(step === 'watch' && { days: countDay(b.days, now) }) };
}

/**
 * They've finished or stopped. What they didn't earn goes back to the campaign, or to the wallet when the campaign's over.
 * `people` is 0 when they left a while ago, and one of us has just said no to something they wrote.
 */
export function leave(b: Business, id: string, amount: Cents, now: Date, people = 1): Business {
  const next = swap(b, id, (c) => ({ ...c, held: { people: Math.max(0, c.held.people - people), amount: c.held.amount - amount } }));
  const c = find(next, id)!;
  const back = freeIn(c);
  if (!['finished', 'cancelled'].includes(c.status) || back <= 0) return keepUp(next, now);
  return { ...swap(next, id, (was) => ({ ...was, returned: was.returned + back })), entries: [...next.entries, { id: newId(), at: now.toISOString(), kind: 'back', amount: back, campaign: id }] };
}

const total = (s: AnswerSet) => sum(s.answers.map((a) => a.people));
const share = (people: number, of: number) => Math.round((people / of) * 100);

/** Plain sums, in words. Why people answered the way they did is for the AI to work out later. */
function lessonFor(s: AnswerSet): string {
  const all = total(s);
  if (all < 5) return 'It’s early. This gets more useful once more people have answered.';
  const right = s.answers.find((a) => a.right);
  if (right) return `${share(right.people, all)} in 100 got it right first time.`;
  const top = [...s.answers].sort((x, y) => y.people - x.people)[0]!;
  return `“${top.text}” is in front, with ${share(top.people, all)} in 100.`;
}

type Counted = { tab: string; question: string; options: string[]; picked: string; right?: string };

/** Adds one answer to the set for its question. Sets are told apart by the words of the question. */
function count(results: Results, { tab, question, options, picked, right }: Counted): Results {
  const at = results.sets.findIndex((s) => s.question === question);
  const names = results.sets.map((s) => s.tab);
  let name = tab;
  for (let n = 2; at < 0 && names.includes(name); n++) name = `${tab} ${n}`;
  const was: AnswerSet = results.sets[at] ?? { tab: name, question, answers: options.map((text) => ({ text, people: 0, ...(text === right && { right: true }) })), lesson: '' };
  const next = { ...was, answers: was.answers.map((a) => (a.text === picked ? { ...a, people: a.people + 1 } : a)) };
  next.lesson = lessonFor(next);
  return { ...results, sets: at < 0 ? [...results.sets, next] : results.sets.map((s, i) => (i === at ? next : s)) };
}

const withResults = (b: Business, id: string, change: (r: Results, c: Campaign) => Results) => swap(b, id, (c) => (c.results ? { ...c, results: change(c.results, c) } : c));

export const firstTries = (question: string) => `${question} First tries.`;

const tellAfter = 10;

/** How often a question is answered right, for the page that shows which ones are too hard. */
function keepAsked(b: Business, c: Campaign, q: Question): Business {
  const set = c.results?.sets.find((s) => s.question === firstTries(q.text));
  if (!set || total(set) < tellAfter) return b;
  const right = share(set.answers.find((a) => a.right)?.people ?? 0, total(set));
  const known = b.asked.find((a) => a.campaign === c.id && a.text === q.text);
  const asked: Asked[] = known ? b.asked.map((a) => (a === known ? { ...a, right } : a)) : [...b.asked, { id: `${c.id}/${q.id}`, campaign: c.id, text: q.text, right }];
  return { ...b, asked };
}

/** Someone's first answer to a question with choices. */
export function answered(b: Business, id: string, q: Question, picked: string): Business {
  const fact = q.kind === 'fact';
  const next = withResults(b, id, (r) => count(r, { tab: fact ? 'Question' : 'Picks', question: fact ? firstTries(q.text) : q.text, options: q.answers, picked, ...(fact && { right: q.answers[q.right] }) }));
  return fact ? keepAsked(next, find(next, id)!, q) : next;
}

/** They got every question right without a second try. */
export const allRight = (b: Business, id: string) => withResults(b, id, (r) => ({ ...r, firstTry: (r.firstTry ?? 0) + 1 }));

const starNames = ['5 stars', '4 stars', '3 stars', '2 stars', '1 star'];

export const rated = (b: Business, id: string, question: string, stars: number, main: boolean) =>
  withResults(b, id, (r) => {
    const counted = count(r, { tab: 'Stars', question, options: starNames, picked: starNames[5 - stars]! });
    if (!main) return counted;
    const all = [...(r.stars ?? [0, 0, 0, 0, 0])];
    all[5 - stars]!++;
    return { ...counted, stars: all as unknown as Results['stars'] };
  });

const mostWritten = 40;
export const wrote = (b: Business, id: string, question: string, text: string) => withResults(b, id, (r) => ({ ...r, wrote: [{ question, text }, ...(r.wrote ?? [])].slice(0, mostWritten) }));

export const agesQuestion = 'Everyone who watched it all, by age';
const ages = ['18 to 24', '25 to 34', '35 to 44', '45 to 54', '55 and over'];

export const whoWatched = (b: Business, id: string, age: number) =>
  withResults(b, id, (r) => {
    const next = count(r, { tab: 'Who', question: agesQuestion, options: ages, picked: ages[age < 25 ? 0 : age < 35 ? 1 : age < 45 ? 2 : age < 55 ? 3 : 4]! });
    return { ...next, sets: next.sets.map((s) => (s.question === agesQuestion && !s.lesson.includes('never single people') ? { ...s, lesson: `${s.lesson} You see groups here, never single people.` } : s)) };
  });

/** Ages stay hidden until there are enough people that nobody could be picked out. */
export const hideFew = (c: Campaign): Campaign => {
  const few = c.results?.sets.find((s) => s.question === agesQuestion && total(s) < tellAfter);
  return few ? { ...c, results: { ...c.results!, sets: c.results!.sets.filter((s) => s !== few) } } : c;
};
