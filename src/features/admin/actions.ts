import { contactProblem } from '@/features/account/contact';
import { feeOn } from '@/features/pricing/bill';
import { addDays, toDay } from '@/lib/dates';
import { formatMoney, shortMoney, type Cents } from '@/lib/money';
import { newId } from '@/lib/newId';
import { capital, plural } from '@/lib/words';
import { balanced, nextNumber, sizeOf } from './books';
import { jobs, switches } from './jobs';
import { changesIn, nextMonday, ruleProblem, rulesOn, waitingOn } from './rules';
import { may, mayAgree, roles, staffNamed } from './staff';
import type { Admin, Area, BookEntry, Dispute, FraudCase, JobId, Move, Payout, Person, QueueId, Role, RulePart, Rules, Staff, SwitchId, Topic, Verdict } from './types';

type Done = { next: Admin; did: string; why: string; about: Topic };
/** Something staff can do. `to` gives the new records and the words for the log, or null when it isn't allowed. */
export type Change = { area: Area; to: (a: Admin, me: Staff, now: Date) => Done | null; /** How to ask the server for the same thing. See commands.ts. */ call?: { name: string; args: unknown[] } };

export type Outcome = { next: Admin } | { stopped: 'role' | 'rule' };

/** The only way anything changes: check the person may do it, do it, and write it in the log. */
export function perform(a: Admin, who: string, change: Change, now: Date): Outcome {
  const me = staffNamed(a, who);
  if (!me || !may(me, change.area)) return { stopped: 'role' };
  const done = change.to(a, me, now);
  if (!done) return { stopped: 'rule' };
  const { next, did, why, about } = done;
  return { next: { ...next, log: [{ id: newId(), at: now.toISOString(), who, did, why, about }, ...next.log] } };
}

const swap = <T extends { id: string }>(list: T[], id: string, change: Partial<T>): T[] => list.map((x) => (x.id === id ? { ...x, ...change } : x));
const said = (text: string) => text.trim().replace(/\s+/g, ' ');

/** For decisions kept somewhere else, such as a business's own records. */
export const wrote = (area: Area, did: string, why: string, about: Topic): Change => ({ area, to: (next) => ({ next, did, why, about }) });

// People

const heldBack = 'On hold while we look into the account.';

/** Samples are linked by name. Two real people can share one, so they never are. */
const called = (p: Person, name: string) => !p.real && p.name === name;

const isTheirs = (p: Person, { owner, person }: Payout) => (owner ? p.id === owner : called(p, person));

/** Stops or restarts payouts. The money itself never moves. */
function setPaused(a: Admin, names: string[], paused: boolean, text: string, now: Date, realId?: string): Admin {
  return {
    ...a,
    people: a.people.map((p) => ((p.real ? p.id === realId : names.includes(p.name)) && !!p.paused !== paused ? { ...p, paused, history: [{ at: now.toISOString(), text }, ...p.history] } : p)),
    payouts: a.payouts.map((p) => {
      if (!(p.owner ? p.owner === realId : names.includes(p.person)) || p.stage !== 'waiting') return p;
      if (paused) return p.state === 'ready' ? { ...p, state: 'held', note: heldBack } : p;
      return p.state === 'held' && p.note === heldBack ? { ...p, state: 'ready', note: 'Ready again' } : p;
    }),
  };
}

export const leastReason = 4;

export const pausePayouts = (id: string, paused: boolean, reason: string): Change => ({
  area: 'people',
  to: (a, _me, now) => {
    const person = a.people.find((p) => p.id === id);
    const why = said(reason);
    if (!person || !!person.paused === paused || why.length < leastReason) return null;
    const text = paused ? `Payouts paused: ${why}` : `Payouts started again: ${why}`;
    return { next: setPaused(a, person.real ? [] : [person.name], paused, text, now, person.id), did: `${paused ? 'paused payouts for' : 'started payouts again for'} ${person.name}`, why, about: 'People' };
  },
});

export const lookedAtEmail = (id: string): Change => ({
  area: 'people',
  to: (a) => {
    const person = a.people.find((p) => p.id === id);
    return person ? { next: a, did: `looked at ${person.name}’s email address`, why: 'Opened from People', about: 'People' } : null;
  },
});

export const judgeId = (id: string, verdict: Verdict): Change => ({
  area: 'people',
  to: (a) => {
    const c = a.ids.find((x) => x.id === id);
    if (!c || c.verdict === 'yes' || c.verdict === 'no') return null;
    const words = { yes: ['said the ID is', 'Same person'], more: ['asked for a new photo from', 'Not clear enough'], no: ['refused the ID from', 'Not the same person'] }[verdict];
    const payout = { yes: { state: 'ready', note: 'First time. ID checked just now.' }, more: { note: 'We’ve asked for a new photo.' }, no: { state: 'held', note: 'The ID didn’t match. They can appeal.' } } as const;
    return {
      next: {
        ...a,
        ids: swap(a.ids, id, { verdict }),
        people: a.people.map((p) => (called(p, c.name) && verdict === 'yes' ? { ...p, needsId: false } : p)),
        payouts: a.payouts.map((p) => (!p.owner && p.person === c.name && p.stage === 'waiting' && p.state === 'id' ? { ...p, ...payout[verdict] } : p)),
      },
      did: verdict === 'yes' ? `approved ${c.name}’s ID` : `${words[0]} ${c.name}`,
      why: words[1]!,
      about: 'People',
    };
  },
});

export const reply = (id: string, text: string): Change => ({
  area: 'people',
  to: (a) => {
    const m = a.messages.find((x) => x.id === id);
    if (!m || m.reply || !text.trim()) return null;
    return { next: { ...a, messages: swap(a.messages, id, { reply: text.trim() }) }, did: `answered ${m.from}`, why: m.title, about: 'People' };
  },
});

export const giveMessage = (id: string, to: string): Change => ({
  area: 'people',
  to: (a, me) => {
    const m = a.messages.find((x) => x.id === id);
    const helper = staffNamed(a, to);
    if (!m || m.reply || !helper || to === me.id) return null;
    return { next: { ...a, messages: swap(a.messages, id, { given: to }) }, did: `gave ${m.from}’s message to ${helper.name}`, why: m.title, about: 'People' };
  },
});

/** The money was set aside when they wrote it, so a yes pays at once. */
export const judgeAnswer = (id: string, verdict: 'yes' | 'no', reason = ''): Change => ({
  area: 'people',
  to: (a) => {
    const h = a.answers.find((x) => x.id === id);
    const why = said(reason);
    if (!h || (verdict === 'no' && why.length < leastReason)) return null;
    return {
      next: { ...a, answers: a.answers.filter((x) => x !== h) },
      did: verdict === 'yes' ? `said yes to what ${h.person} wrote about “${h.ad}”` : `said no to what ${h.person} wrote about “${h.ad}”`,
      why: verdict === 'yes' ? `${formatMoney(h.reward)} paid` : why,
      about: 'People',
    };
  },
});

// Work to share out

export const queueArea: Record<QueueId, Area> = { payouts: 'money', ads: 'ads', answers: 'people', messages: 'people', ids: 'people', disputes: 'safety', businesses: 'businesses', fraud: 'safety' };

/** Gives a whole pile of work to someone, or takes it back. */
export const giveQueue = (queue: QueueId, name: string, to: string | null): Change => ({
  area: queueArea[queue],
  to: (a) => {
    const helper = to ? staffNamed(a, to) : undefined;
    if (to ? !helper || a.given[queue] === to : !a.given[queue]) return null;
    return { next: { ...a, given: { ...a.given, [queue]: to ?? undefined } }, did: helper ? `gave ${name} to ${helper.name}` : `took ${name} back`, why: 'Shared out from Today', about: 'People' };
  },
});

// Businesses and ads

export const failed = (checks: { ok: boolean }[]) => checks.filter((c) => !c.ok).length;

export const judgeBusiness = (id: string, verdict: Verdict, note = ''): Change => ({
  area: 'businesses',
  to: (a) => {
    const b = a.applicants.find((x) => x.id === id);
    const words = said(note);
    if (b?.real && verdict !== 'yes' && words.length < leastReason) return null;
    if (!b || b.verdict === verdict || b.verdict === 'yes' || b.verdict === 'no' || (verdict === 'yes' && failed(b.checks) > 0)) return null;
    const did = { yes: `let ${b.name} in`, more: `asked ${b.name} for more`, no: `turned down ${b.name}` }[verdict];
    const why = verdict === 'yes' ? 'Every check passed' : words || b.checks.filter((c) => !c.ok).map((c) => c.text).join('. ') || 'Asked them to get in touch';
    const clients = verdict === 'yes' ? [...a.clients, { id: b.id, name: b.name, about: b.about.split(',')[0]!, running: 0, spent: 0 }] : a.clients;
    return { next: { ...a, clients, applicants: b.real ? a.applicants.filter((x) => x !== b) : swap(a.applicants, id, { verdict }) }, did, why, about: 'Ads' };
  },
});

export const stopClient = (id: string, stopped: boolean): Change => ({
  area: 'businesses',
  to: (a) => {
    const c = a.clients.find((x) => x.id === id);
    if (!c || !!c.stopped === stopped) return null;
    return { next: { ...a, clients: swap(a.clients, id, { stopped }) }, did: stopped ? `stopped every ad from ${c.name}` : `let ${c.name}’s ads run again`, why: stopped ? 'Anyone halfway through still gets paid' : 'Started from Businesses', about: 'Ads' };
  },
});

export const judgeAd = (id: string, verdict: Verdict, note: string, problems: number): Change => ({
  area: 'ads',
  to: (a) => {
    const ad = a.ads.find((x) => x.id === id);
    if (!ad || ad.verdict || (verdict === 'yes' && (problems > 0 || ad.blocked)) || (verdict === 'more' && !note.trim())) return null;
    const did = { yes: 'approved', more: 'sent back', no: 'didn’t allow' }[verdict];
    return { next: { ...a, ads: swap(a.ads, id, { verdict }) }, did: `${did} “${ad.name}” from ${ad.business}`, why: verdict === 'yes' ? 'Every claim checked' : said(note) || 'Against our ad rules', about: 'Ads' };
  },
});

export const stopAd = (id: string, stopped: boolean): Change => ({
  area: 'ads',
  to: (a) => {
    const ad = a.live.find((x) => x.id === id);
    if (!ad || !!ad.stopped === stopped) return null;
    return { next: { ...a, live: swap(a.live, id, { stopped }) }, did: `${stopped ? 'stopped' : 'started'} “${ad.name}”${stopped ? '' : ' again'}`, why: ad.complaint ?? 'Nobody had complained', about: 'Ads' };
  },
});

/** Under this many right answers in 100, a question costs people money they should have earned. */
export const tooHard = 30;

export const pauseQuestion = (id: string, paused: boolean): Change => ({
  area: 'ads',
  to: (a) => {
    const q = a.asked.find((x) => x.id === id);
    if (!q || !!q.paused === paused) return null;
    return { next: { ...a, asked: swap(a.asked, id, { paused }) }, did: `${paused ? 'paused' : 'brought back'} the question “${q.text}”`, why: `${q.right} in 100 get it right`, about: 'Ads' };
  },
});

// Money

/** Adds one balanced entry. Nothing in the books is ever edited or removed. */
function book(a: Admin, name: string, why: string, moves: Move[], now: Date, real = false): Admin {
  const made: BookEntry = { id: nextNumber(a), at: now.toISOString(), name, why, moves, ...(real && { real }) };
  if (!balanced(made)) throw new Error(`${name} doesn’t add up to zero`);
  return { ...a, entries: [made, ...a.entries] };
}

const wallet = (name: string, amount: Cents): Move => ({ party: `${name}’s wallet`, pot: 'wallets', amount });

export const readyToSend = (a: Admin) => a.payouts.filter((p) => p.stage === 'waiting' && p.state === 'ready');

/** Sends payouts that are ready. All of them go, or none do. */
export const sendPayouts = (ids: string[]): Change => ({
  area: 'money',
  to: (a, _me, now) => {
    const going = readyToSend(a).filter((p) => ids.includes(p.id) && !a.people.some((x) => isTheirs(x, p) && x.paused));
    if (a.off.payouts || !going.length || going.length !== new Set(ids).size) return null;
    const next = going.reduce((latest, p) => {
      const booked = book(latest, `${p.person} took out ${shortMoney(p.amount)}`, `Sent to: ${p.to.toLowerCase()}.`, [p.owner ? { party: `${p.person}’s money on its way out`, pot: 'wallets', amount: -p.amount } : wallet(p.person, -p.amount), { party: `${p.person}’s ${p.to.startsWith('Card') ? 'card' : 'bank'}`, pot: 'outside', amount: p.amount }], now, !!p.owner);
      return {
        ...booked,
        payouts: swap(booked.payouts, p.id, { stage: 'moving', at: now.toISOString() }),
        people: booked.people.map((x) => (called(x, p.person) ? { ...x, wallet: x.wallet - p.amount, history: [{ at: now.toISOString(), text: `${shortMoney(p.amount)} left for the ${p.to.startsWith('Card') ? 'card' : 'bank'}` }, ...x.history] } : x)),
      };
    }, a);
    const total = shortMoney(going.reduce((t, p) => t + p.amount, 0));
    return { next, did: going.length === 1 ? `sent ${going[0]!.person} ${total}` : `sent ${total} to ${plural(going.length, 'person', 'people')}`, why: going.length === 1 ? going[0]!.note || 'Ready to go' : going.map((p) => p.person).join(', '), about: 'Money' };
  },
});

export const holdPayout = (id: string, hold: boolean): Change => ({
  area: 'money',
  to: (a) => {
    const p = a.payouts.find((x) => x.id === id);
    if (!p || p.stage !== 'waiting' || p.state !== (hold ? 'ready' : 'held')) return null;
    // A paused person's payout, or one whose ID was refused, can't be let go from here.
    if (!hold && (a.people.some((x) => isTheirs(x, p) && x.paused) || a.ids.some((x) => !p.owner && x.name === p.person && x.verdict !== undefined && x.verdict !== 'yes'))) return null;
    return { next: { ...a, payouts: swap(a.payouts, id, hold ? { state: 'held', note: `On hold. We’ve told ${p.person} why.` } : { state: 'ready', note: 'Ready again' }) }, did: `${hold ? 'held' : 'let go of'} ${p.person}’s payout`, why: `${shortMoney(p.amount)}. The money ${hold ? 'stays in the wallet' : 'can be sent now'}.`, about: 'Money' };
  },
});

export const askForNumber = (id: string): Change => ({
  area: 'money',
  to: (a) => {
    const p = a.payouts.find((x) => x.id === id);
    if (p?.stage !== 'back' || p.asked) return null;
    return { next: { ...a, payouts: swap(a.payouts, id, { asked: true, note: `We’ve asked ${p.person} for the right number.` }) }, did: `asked ${p.person} for the right account number`, why: `${shortMoney(p.amount)} came back from the bank`, about: 'Money' };
  },
});

export const matchMoney = (owner: string): Change => ({
  area: 'money',
  to: (a, _me, now) => {
    const { amount, owner: known, note } = a.nameless;
    if (known || !a.clients.some((c) => c.name === owner)) return null;
    const next = book(a, `Matched ${shortMoney(amount)} to ${owner}`, `It came by bank with the note “${note}”.`, [{ party: 'Money with no name', pot: 'sorting', amount: -amount }, { party: `${owner}’s wallet`, pot: 'unused', amount }], now);
    return { next: { ...next, nameless: { ...a.nameless, owner } }, did: `matched ${shortMoney(amount)} to ${owner}`, why: `The note said “${note}”`, about: 'Money' };
  },
});

/** Where a correction can take money from or put it: whoever was in the entry, or us. Never outside, because that needs a real payment. */
export function partiesIn(e: BookEntry): Omit<Move, 'amount'>[] {
  const inside = e.moves.filter((m) => m.pot !== 'outside' && (!e.real || m.key)).map(({ party, pot, key }) => ({ party, pot, ...(key && { key }) }));
  return inside.some((m) => m.pot === 'ours') ? inside : [...inside, { party: 'Us', pot: 'ours', ...(e.real && { key: 'ours' }) }];
}

/** Starts a correction. Nothing moves until someone else agrees. */
export const correct = (entryId: string, amount: Cents, fromName: string, toName: string, reason: string): Change => ({
  area: 'money',
  to: (a, me, now) => {
    const e = a.entries.find((x) => x.id === entryId);
    const from = e && partiesIn(e).find((p) => p.party === fromName);
    const to = e && partiesIn(e).find((p) => p.party === toName);
    const why = said(reason);
    if (!e || !from || !to || from === to || !Number.isInteger(amount) || amount <= 0 || amount > sizeOf(e) || why.length < leastReason) return null;
    if (a.proposals.some((p) => p.kind === 'correction' && p.entry === entryId && !p.agreed)) return null;
    const what = `Move ${formatMoney(amount)} from ${from.party} to ${to.party}`;
    return { next: { ...a, proposals: [...a.proposals, { id: newId(), kind: 'correction', by: me.id, at: now.toISOString(), what, entry: entryId, amount, from, to, why }] }, did: `asked to put ${entryId} right`, why: `${what}. ${why}`, about: 'Money' };
  },
});

// Fraud and disputes

export const inCase = (c: Pick<FraudCase, 'accounts'>, out: readonly string[]) => c.accounts.filter((x) => !out.includes(x));

/** Nobody loses an account here. The strongest thing this can do is hold payouts while a person looks. */
export const judgeCase = (id: string, verdict: NonNullable<FraudCase['verdict']>, out: string[]): Change => ({
  area: 'safety',
  to: (a, _me, now) => {
    const c = a.cases.find((x) => x.id === id);
    if (!c || c.verdict === 'fine') return null;
    const names = inCase(c, out);
    if (verdict !== 'fine' && !names.length) return null;
    const next = { ...a, cases: swap(a.cases, id, { verdict, out }) };
    const many = plural(names.length, 'account');
    const did = { pause: `paused payouts for ${many}`, id: `asked ${many} for an ID`, fine: `closed the case “${c.tab}”` }[verdict];
    const why = verdict === 'fine' ? 'They all looked real' : `${c.saw[0]} ${names.join(', ')}`;
    return { next: verdict === 'pause' && !c.real ? setPaused(next, names, true, `Payouts paused: ${c.hub.toLowerCase()} as other accounts`, now) : next, did, why, about: 'People' };
  },
});

export const leastExplained = 10;

/** Pays what's fair, once. A business pays our fee on top, the same as for any reward. */
export const settleDispute = (id: string, paid: Cents, by: 'business' | 'us', reason: string): Change => ({
  area: 'safety',
  to: (a, _me, now) => {
    const d = a.disputes.find((x) => x.id === id);
    const why = said(reason);
    if (!d || d.result || !Number.isInteger(paid) || paid < 0 || paid > d.most || why.length < leastExplained) return null;
    const settled: Admin = { ...a, disputes: swap<Dispute>(a.disputes, id, { result: { paid, by, why } }) };
    const did = paid ? `gave ${d.person} ${formatMoney(paid)}` : `paid ${d.person} nothing`;
    if (!paid) return { next: settled, did, why, about: 'Money' };
    const fee = feeOn(paid, rulesOn(a, now).fee);
    const moves: Move[] = by === 'us' ? [{ party: 'Us', pot: 'ours', amount: -paid }, wallet(d.person, paid)] : [{ party: `${d.ad}, campaign money`, pot: 'campaigns', amount: -(paid + fee) }, wallet(d.person, paid), { party: 'Us', pot: 'ours', amount: fee }];
    const next = book(settled, `${d.person} got ${formatMoney(paid)} after a dispute`, why, moves, now);
    return {
      next: { ...next, people: next.people.map((p) => (called(p, d.person) ? { ...p, wallet: p.wallet + paid, earned: p.earned + paid, history: [{ at: now.toISOString(), text: `Given ${formatMoney(paid)} after a dispute` }, ...p.history] } : p)) },
      did,
      why,
      about: 'Money',
    };
  },
});

// Rules, and saying yes to each other

const partNames: Record<RulePart, string> = { ranks: 'ranks', prices: 'prices', platform: 'platform' };

const lengthWords = ['5', '10', '20', '30', '45', '60'];
/** What a change to the rules does, in one line. */
export function inPlainWords(set: Partial<Rules>, now: Rules, rankNames: readonly string[]): string {
  const said: string[] = [];
  set.scores?.forEach((s, i) => s !== now.scores[i] && said.push(`${rankNames[i]} starts at ${s}, not ${now.scores[i]}`));
  if (set.weights) said.push('a new mix for the score');
  if (set.fee !== undefined) said.push(`our fee goes from ${now.fee}% to ${set.fee}%`);
  set.lengths?.forEach((v, i) => v !== now.lengths[i] && said.push(`${lengthWords[i]}-second ads pay ${formatMoney(v)}, not ${formatMoney(now.lengths[i]!)}`));
  if (set.first !== undefined) said.push(`the first withdrawal is ${shortMoney(set.first)}`);
  if (set.later !== undefined) said.push(`later withdrawals start at ${shortMoney(set.later)}`);
  if (set.bonus !== undefined) said.push(`the friend bonus is ${shortMoney(set.bonus)}`);
  if (set.discount !== undefined) said.push(set.discount ? 'the discount goes on' : 'the discount goes off');
  if (set.countries) said.push(`open in ${set.countries.join(', ')}`);
  if (set.age !== undefined) said.push(`the youngest age is ${set.age}`);
  if (set.room !== undefined) said.push(set.room === null ? 'any number of people can join' : `up to ${set.room} people can join`);
  return capital(said.join(', '));
}

export const proposeRules = (part: RulePart, draft: Rules, starts: string, rankNames: readonly string[]): Change => ({
  area: 'rules',
  to: (a, me, now) => {
    const current = rulesOn(a, now);
    const set = changesIn(part, draft, current);
    if (!Object.keys(set).length || waitingOn(a, part) || ruleProblem({ ...current, ...set }) || starts <= toDay(now) || starts > toDay(addDays(now, 366))) return null;
    const what = inPlainWords(set, current, rankNames);
    return { next: { ...a, proposals: [...a.proposals, { id: newId(), kind: 'rules', by: me.id, at: now.toISOString(), what, part, set, starts }] }, did: `asked to change the ${partNames[part]}`, why: what, about: 'Rules' };
  },
});

/** A second person says yes. `mayAgree` decides who that can be. */
export const agree = (id: string): Change => ({
  area: 'money',
  to: (a, me, now) => {
    const p = a.proposals.find((x) => x.id === id);
    if (!p || p.agreed || !mayAgree(a, p, me)) return null;
    const agreed = { by: me.id, at: now.toISOString() };
    const asked = staffNamed(a, p.by)?.name ?? 'Someone';
    if (p.kind === 'correction') {
      const next = book(a, `Put ${p.entry} right`, `${p.why}. ${asked} asked and ${me.name} agreed.`, [{ ...p.from, amount: -p.amount }, { ...p.to, amount: p.amount }], now, !!p.from.key);
      return { next: { ...next, proposals: a.proposals.map((x) => (x === p ? { ...p, agreed } : x)) }, did: `agreed to put ${p.entry} right`, why: `${asked} asked. ${p.what}`, about: 'Money' };
    }
    if (ruleProblem({ ...rulesOn(a, now), ...p.set })) return null;
    // Everyone gets notice, even when the yes comes late.
    const starts = p.starts > toDay(now) ? p.starts : nextMonday(now);
    return { next: { ...a, proposals: a.proposals.map((x) => (x === p ? { ...p, starts, agreed } : x)) }, did: `agreed to change the ${partNames[p.part]}`, why: `${asked} asked. ${p.what}`, about: 'Rules' };
  },
});

/** The person who asked takes it back, or the one who'd agree says no. */
export const dropProposal = (id: string): Change => ({
  area: 'money',
  to: (a, me) => {
    const p = a.proposals.find((x) => x.id === id);
    if (!p || p.agreed || (p.by !== me.id && !mayAgree(a, p, me))) return null;
    return { next: { ...a, proposals: a.proposals.filter((x) => x !== p) }, did: p.by === me.id ? 'took back a change' : 'said no to a change', why: p.what, about: p.kind === 'rules' ? 'Rules' : 'Money' };
  },
});

export const flipSwitch = (id: SwitchId, on: boolean): Change => ({
  area: 'rules',
  to: (a) => {
    const s = switches.find((x) => x.id === id)!;
    if (!a.off[id] === on) return null;
    return { next: { ...a, off: { ...a.off, [id]: !on } }, did: `${on ? 'switched on' : 'stopped'}: ${s.name.toLowerCase()}`, why: on ? s.on : s.off, about: 'Rules' };
  },
});

const jobNamed = (id: JobId) => jobs.find((j) => j.id === id)!;

export const flipJob = (id: JobId, on: boolean): Change => ({
  area: 'rules',
  to: (a) => {
    if (!a.ai.off[id] === on) return null;
    return { next: { ...a, ai: { ...a.ai, off: { ...a.ai.off, [id]: !on } } }, did: `switched the AI ${on ? 'on' : 'off'} for ${jobNamed(id).name.toLowerCase()}`, why: on ? jobNamed(id).does : jobNamed(id).without, about: 'Rules' };
  },
});

export const setSure = (id: JobId, sure: number): Change => ({
  area: 'rules',
  to: (a) => {
    const was = a.ai.sure[id] ?? jobNamed(id).sure;
    if (was === undefined || was === sure || !Number.isInteger(sure) || sure < 50 || sure > 99) return null;
    return { next: { ...a, ai: { ...a.ai, sure: { ...a.ai.sure, [id]: sure } } }, did: `set how sure the AI has to be for ${jobNamed(id).name.toLowerCase()}`, why: `From ${was}% to ${sure}%`, about: 'Rules' };
  },
});

/** Enough to try it out, and enough for a busy month. */
export const leastCap = 1000;
export const mostCap = 2_000_000;

export const setCap = (cap: Cents): Change => ({
  area: 'rules',
  to: (a) => {
    if (cap === a.ai.cap || !Number.isInteger(cap) || cap < leastCap || cap > mostCap) return null;
    return { next: { ...a, ai: { ...a.ai, cap } }, did: 'changed the most the AI can spend in a month', why: `From ${shortMoney(a.ai.cap)} to ${shortMoney(cap)}`, about: 'Rules' };
  },
});

/** There's always at least one owner. */
export const setRole = (id: string, role: Role): Change => ({
  area: 'staff',
  to: (a) => {
    const s = staffNamed(a, id);
    if (!s || s.role === role || (s.role === 'owner' && a.staff.filter((x) => x.role === 'owner').length === 1)) return null;
    return { next: { ...a, staff: swap(a.staff, id, { role }) }, did: `changed what ${s.name} can do`, why: `From ${roles[s.role].name.toLowerCase()} to ${roles[role].name.toLowerCase()}`, about: 'Rules' };
  },
});

const moons = ['moonGreen', 'moonViolet', 'moonTeal', 'moonAmber', 'moonPink'] as const;

/** The phone number is where their codes go. The server keeps it, and nobody sees it in here. */
export const addStaff = (name: string, email: string, phone: string, role: Role): Change => ({
  area: 'staff',
  to: (a) => {
    const who = said(name);
    const address = email.trim().toLowerCase();
    if (!who || contactProblem({ kind: 'email', value: address }) || contactProblem({ kind: 'phone', value: phone }) || a.staff.some((s) => s.email === address)) return null;
    const id = `${who.toLowerCase().replace(/[^a-z]+/g, '') || 'staff'}-${newId().slice(0, 4)}`;
    return { next: { ...a, staff: [...a.staff, { id, name: who, email: address, role, art: moons[a.staff.length % moons.length]! }] }, did: `let ${who} into the admin center`, why: roles[role].name, about: 'Rules' };
  },
});

/** They're signed out at once, and work they were given goes back on the pile. */
export const removeStaff = (id: string): Change => ({
  area: 'staff',
  to: (a, me) => {
    const s = staffNamed(a, id);
    if (!s || s.id === me.id || s.role === 'owner') return null;
    const given = Object.fromEntries(Object.entries(a.given).filter(([, who]) => who !== id));
    return { next: { ...a, given, messages: a.messages.map((m) => (m.given === id ? { ...m, given: undefined } : m)), staff: a.staff.filter((x) => x !== s) }, did: `closed the admin center to ${s.name}`, why: roles[s.role].name, about: 'Rules' };
  },
});
