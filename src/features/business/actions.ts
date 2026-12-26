import { toDay } from '@/lib/dates';
import type { Cents } from '@/lib/money';
import { newId } from '@/lib/newId';
import { freeIn, leftIn, readyToSpend, setAside } from './money';
import { blankPlan, problemsWith } from './plan';
import type { Business, Campaign, Entry, Plan, Status } from './types';

/**
 * Every change a business can make. Each takes the records as they are and gives back new ones,
 * or null when it isn't allowed. Money only ever moves by adding an entry, so it always adds up.
 */
type Change = Business | null;

const entry = (now: Date, kind: Entry['kind'], amount: Cents, extra: Partial<Entry> = {}): Entry => ({ id: newId(), at: now.toISOString(), kind, amount, ...extra });
const withEntries = (b: Business, ...added: Entry[]): Business => ({ ...b, entries: [...b.entries, ...added] });

export const find = (b: Business, id: string) => b.campaigns.find((c) => c.id === id);
const swap = (b: Business, id: string, change: (c: Campaign) => Campaign): Business => ({ ...b, campaigns: b.campaigns.map((c) => (c.id === id ? change(c) : c)) });
const become = (c: Campaign, status: Status, now: Date): Campaign => ({ ...c, status, since: now.toISOString() });

export const topUpBy = 50_000;
export const leastAdded = 1000;
export const mostAdded = 10_000_000;

type Paid = Pick<Entry, 'id' | 'kind' | 'by'> & { amount: Cents; coming?: boolean };
const paidIn = ({ id, kind, amount, by }: Paid, now: Date, extra: Partial<Entry>): Entry => ({ ...entry(now, kind, amount, { by, ...extra }), id });
const swapEntry = (b: Business, id: string, extra: Partial<Entry>): Business => ({ ...b, entries: b.entries.map((e) => (e.id === id ? { ...e, ...extra } : e)) });
const has = (b: Business, id: string) => b.entries.some((e) => e.id === id);

/** Money that's here, or on its way from a bank. The second time, it's the same money landing. */
export const moneyIn = (b: Business, p: Paid, now: Date): Business => (has(b, p.id) ? (p.coming ? b : landed(b, p.id)) : withEntries(b, paidIn(p, now, p.coming ? { coming: true } : {})));

/** It never came. It stays on the list, and doesn't count. A top-up that fails isn't tried again until they say so. */
export function moneyFailed(b: Business, p: Paid, now: Date): Business {
  const next = has(b, p.id) ? swapEntry(b, p.id, { coming: false, failed: true }) : withEntries(b, paidIn(p, now, { failed: true }));
  return p.kind === 'topped-up' ? { ...next, auto: { ...b.auto, on: false } } : next;
}

/** Money from a bank has landed, or a refund has reached the card or bank it was going to. */
export const landed = (b: Business, id: string): Business => (b.entries.some((e) => e.id === id && e.coming) ? swapEntry(b, id, { coming: false }) : b);

/** Whether to ask for a top-up. Only looked at after money leaves the wallet, so moving the slider never charges a card. */
export const runsLow = (b: Business) => b.auto.on && !!b.card && readyToSpend(b) < b.auto.below;

/** A payment that some of the money goes back to. */
export type Part = { id: string; amount: Cents; by: 'card' | 'bank' };
export const takeOutParts = (b: Business, parts: Part[], now: Date): Business => withEntries(b, ...parts.map(({ id, amount, by }) => ({ ...entry(now, 'refund', -amount, { by, coming: true }), id })));

/** Sends money that isn't promised to anything back to the card or bank it came from. The server knows which. */
export function takeOut(b: Business, now: Date): Change {
  const ready = readyToSpend(b);
  return ready > 0 ? takeOutParts(b, [{ id: newId(), amount: ready, by: b.card ? 'card' : 'bank' }], now) : null;
}

/** The card or bank couldn't take it, so it's ready to spend again. */
export const refundFailed = (b: Business, id: string): Business => swapEntry(b, id, { coming: false, failed: true });

/** A bank took a payment back while it decides, or gave it back. */
export const questioned = (b: Business, id: string, amount: Cents, now: Date): Business => withEntries(b, { ...entry(now, amount < 0 ? 'questioned' : 'settled', amount), id });

export const takesMoney = ({ status }: Campaign) => ['ready', 'scheduled', 'running', 'paused', 'empty'].includes(status);

/** A campaign that had run out carries on by itself once there's enough for one more person. */
export function giveTo(b: Business, id: string, amount: Cents, now: Date): Change {
  const c = find(b, id);
  if (!c || !takesMoney(c) || amount <= 0 || readyToSpend(b) < amount) return null;
  const next = swap(b, id, (was) => {
    const more = { ...was, budget: was.budget + amount, plan: { ...was.plan, budget: was.budget + amount } };
    return was.status === 'empty' && freeIn(more) >= setAside(more.plan.pay, more.fee) ? become(more, 'running', now) : more;
  });
  return withEntries(next, entry(now, 'more', -amount, { campaign: id }));
}

export const canStart = (c: Campaign) => ['ready', 'scheduled', 'paused'].includes(c.status) && !c.halted && freeIn(c) >= setAside(c.plan.pay, c.fee);

export function start(b: Business, id: string, now: Date): Change {
  const c = find(b, id);
  if (!c || !canStart(c)) return null;
  const today = toDay(now);
  return swap(b, id, (was) => become({ ...was, plan: { ...was.plan, starts: was.plan.starts > today ? today : was.plan.starts } }, 'running', now));
}

export const pause = (b: Business, id: string, now: Date): Change => (find(b, id)?.status === 'running' ? swap(b, id, (c) => become(c, 'paused', now)) : null);

/** Ends it for good. Money nobody has been promised goes back to the wallet. People halfway through can still finish. */
export function stop(b: Business, id: string, now: Date): Change {
  const c = find(b, id);
  if (!c || !takesMoney(c)) return null;
  const back = freeIn(c);
  const begun = c.paid.length > 0 || c.held.people > 0;
  const next = swap(b, id, ({ edit: _edit, waiting: _waiting, ...was }) => ({ ...become(was, begun ? 'finished' : 'cancelled', now), returned: was.returned + back }));
  return back > 0 ? withEntries(next, entry(now, 'back', back, { campaign: id })) : next;
}

/** Stops the check and gives the money back, so it can be changed again. */
export function takeBack(b: Business, id: string, now: Date): Change {
  const c = find(b, id);
  if (c?.status !== 'checking') return null;
  const next = swap(b, id, (was) => ({ ...become(was, 'draft', now), budget: 0 }));
  return c.budget > 0 ? withEntries(next, entry(now, 'back', c.budget, { campaign: id })) : next;
}

const draft = (id: string, plan: Plan, fee: number, now: Date, extra: Partial<Campaign> = {}): Campaign => ({
  id,
  art: 'shoe',
  status: 'draft',
  since: now.toISOString(),
  plan,
  fee,
  budget: 0,
  paid: [],
  held: { people: 0, amount: 0 },
  returned: 0,
  results: null,
  ...extra,
});

/** Newest first. It takes the place of an untouched one, so opening the builder twice doesn't leave empties behind. */
export function newDraft(b: Business, now: Date, plan?: Partial<Plan>, id = newId()): Business {
  const made = draft(id, { ...blankPlan(now), ...plan }, b.fee, now, plan ? {} : { blank: true });
  return { ...b, campaigns: [made, ...b.campaigns.filter((c) => !c.blank)] };
}

/** Same ad and questions, with fresh dates and nothing spent. */
export function copy(b: Business, id: string, now: Date, as = newId()): Change {
  const c = find(b, id);
  if (!c) return null;
  const { starts, ends } = blankPlan(now);
  const made = draft(as, { ...c.plan, name: `${c.plan.name} again`.slice(0, 34), starts, ends }, b.fee, now, { art: c.art });
  return { ...b, campaigns: [made, ...b.campaigns] };
}

export const canEdit = ({ status }: Campaign) => ['draft', 'changes', 'ready', 'scheduled', 'running', 'paused', 'empty'].includes(status);
/** Not approved yet, so typing changes the campaign itself. */
export const unsent = ({ status }: Campaign) => status === 'draft' || status === 'changes';
/** What the builder shows. */
export const workingPlan = (c: Campaign): Plan => c.edit ?? c.waiting ?? c.plan;

export function edit(b: Business, id: string, change: Partial<Plan>): Change {
  const c = find(b, id);
  if (!c || !canEdit(c)) return null;
  return swap(b, id, ({ blank: _blank, ...was }) => {
    const plan = { ...workingPlan(was), ...change };
    return unsent(was) ? { ...was, plan } : { ...was, edit: plan };
  });
}

export const discardEdit = (b: Business, id: string) => swap(b, id, ({ edit: _edit, fix: _fix, ...c }) => c);

export const removeDraft = (b: Business, id: string): Change => (find(b, id)?.status === 'draft' ? { ...b, campaigns: b.campaigns.filter((c) => c.id !== id) } : null);

/** The parts a person has to check before anyone sees them. */
const checkedParts = ({ name, about, goal, kind, file, seconds, captions, said = [], questions }: Plan) =>
  JSON.stringify([name, about, goal, kind, file?.id ?? file?.name, seconds, captions, said.map(({ at, text }) => [at, text]), questions.map(({ kind: k, text, answers, right }) => [k, text, answers, right])]);

export const needsCheck = (c: Campaign) => unsent(c) || checkedParts(workingPlan(c)) !== checkedParts(c.plan);

/** The least a running campaign's budget can be: what's spent plus what people have been promised. */
export const leastBudget = (c: Campaign): Cents => (unsent(c) ? 0 : c.budget - freeIn(c));

/** How much more the wallet needs before this can be sent. */
export const shortBy = (b: Business, c: Campaign): Cents => Math.max(0, workingPlan(c).budget - (unsent(c) ? 0 : c.budget) - readyToSpend(b));

/** Why it can't be sent yet, with the step to fix it on. */
export function sendProblem(b: Business, c: Campaign, now: Date): { step: number; text: string } | null {
  const plan = workingPlan(c);
  const first = problemsWith(plan, c.fee, now, !unsent(c) && c.status !== 'scheduled')[0];
  if (first) return first;
  if (plan.budget < leastBudget(c)) return { step: 6, text: 'That’s less than you’ve already spent' };
  if (shortBy(b, c) > 0) return { step: 6, text: 'There isn’t enough in your wallet yet' };
  return null;
}

/**
 * Sets the money aside and sends it to be checked. For a campaign that's already approved, new rewards,
 * dates and people count straight away, and new words or a new ad wait while the old version carries on.
 */
export function send(b: Business, id: string, now: Date): Change {
  const c = find(b, id);
  if (!c || !canEdit(c) || sendProblem(b, c, now)) return null;
  const plan = workingPlan(c);
  const move = plan.budget - (unsent(c) ? 0 : c.budget);
  const next = swap(b, id, ({ edit: _edit, waiting: _waiting, fix: _fix, blank: _blank, ...was }) => {
    if (unsent(c)) return { ...become(was, 'checking', now), plan, budget: plan.budget };
    const { audience, know, pay, budget, daily, most, starts, ends } = plan;
    const updated = { ...was, plan: { ...was.plan, audience, know, pay, budget, daily, most, starts, ends }, budget, ...(needsCheck(c) && { waiting: plan }) };
    return was.status === 'empty' && freeIn(updated) >= setAside(pay, was.fee) ? become(updated, 'running', now) : updated;
  });
  if (move === 0) return next;
  const kind = move < 0 ? 'back' : unsent(c) ? 'setup' : 'more';
  return withEntries(next, entry(now, kind, -move, { campaign: id }));
}

/** Things that happen by themselves: start days arrive, end days pass, and money runs out. */
export function keepUp(b: Business, now: Date): Business {
  const today = toDay(now);
  return b.campaigns.reduce((latest, c) => {
    if (c.status === 'scheduled' && c.plan.starts <= today) return start(latest, c.id, now) ?? latest;
    if (['running', 'paused'].includes(c.status) && c.plan.ends < today) return stop(latest, c.id, now) ?? latest;
    if (c.status === 'running' && leftIn(c) < setAside(c.plan.pay, c.fee)) return swap(latest, c.id, (was) => become(was, 'empty', now));
    return latest;
  }, b);
}

/** The business said yes or no to our better version of a question. */
export function answerSuggestion(b: Business, id: string, choice: 'new' | 'old'): Change {
  const asked = b.asked.find((a) => a.id === id);
  if (!asked?.better) return null;
  const next = { ...b, asked: b.asked.map((a) => (a.id === id ? { ...a, choice } : a)) };
  if (choice === 'old') return next;
  return swap(next, asked.campaign, (c) => ({ ...c, plan: { ...c.plan, questions: c.plan.questions.map((q) => (q.text === asked.text ? { ...q, text: asked.better! } : q)) } }));
}

/** What our own staff decide, in the admin center. */

export const awaitingCheck = (c: Campaign) => c.status === 'checking' || c.waiting !== undefined;

/** Approved. A new campaign waits for its first day or for the business to start it. A change replaces the old words. */
export function approve(b: Business, id: string, now: Date): Change {
  const c = find(b, id);
  if (!c || !awaitingCheck(c) || !b.checks.passed) return null;
  return swap(b, id, ({ waiting, fix: _fix, ...was }) => {
    if (was.status === 'checking') return become(was, was.plan.starts > toDay(now) ? 'scheduled' : 'ready', now);
    const { name, about, goal, kind, file, seconds, captions, said, questions } = waiting!;
    return { ...was, plan: { ...was.plan, name, about, goal, kind, file, seconds, captions, said, questions } };
  });
}

/** Puts a new campaign's money back in the wallet, so it's there whatever they do next. */
function unsend(b: Business, c: Campaign, status: Status, fix: string, now: Date): Business {
  const next = swap(b, c.id, (was) => ({ ...become(was, status, now), budget: 0, fix }));
  return c.budget > 0 ? withEntries(next, entry(now, 'back', c.budget, { campaign: c.id })) : next;
}

export function sendBack(b: Business, id: string, fix: string, now: Date): Change {
  const c = find(b, id);
  if (!c || !awaitingCheck(c) || !fix.trim()) return null;
  if (c.status === 'checking') return unsend(b, c, 'changes', fix.trim(), now);
  return swap(b, id, ({ waiting, ...was }) => ({ ...was, edit: was.edit ?? waiting!, fix: fix.trim() }));
}

export function refuse(b: Business, id: string, why: string, now: Date): Change {
  const c = find(b, id);
  if (!c || !awaitingCheck(c)) return null;
  if (c.status === 'checking') return unsend(b, c, 'cancelled', why.trim() || 'It’s against our ad rules', now);
  return swap(b, id, ({ waiting: _waiting, ...was }) => was);
}


/** Our staff stop an ad while they look into something, or let it run again. Its money stays where it is. */
export const halt = (b: Business, id: string, on: boolean): Change => {
  const c = find(b, id);
  return c && !!c.halted !== on ? swap(b, id, ({ halted: _halted, ...was }) => ({ ...was, ...(on && { halted: true }) })) : null;
};

export const hushQuestion = (b: Business, id: string, question: string, on: boolean): Change => {
  const c = find(b, id);
  if (!c || !c.plan.questions.some((q) => q.id === question) || (c.quiet ?? []).includes(question) === on) return null;
  return swap(b, id, (was) => ({ ...was, quiet: on ? [...(was.quiet ?? []), question] : was.quiet!.filter((q) => q !== question) }));
};
