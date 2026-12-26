import { nothingKept, together, type BusinessAccess, type Kept } from '@/features/business/access';
import * as act from '@/features/business/actions';
import { commands, type Args, type CommandName } from '@/features/business/commands';
import { freeIn, readyToSpend } from '@/features/business/money';
import { hideFew } from '@/features/business/results';
import { mayDo } from '@/features/business/team';
import type { Business, Campaign, Entry, Plan, Role } from '@/features/business/types';
import { toDay } from '@/lib/dates';
import { formatMoney } from '@/lib/money';
import { contactProblem } from '@/features/account/contact';
import { withSummaries } from './ai/summing';
import { businessById, businessOf } from './businesses';
import type { Db } from './db';
import { isDemo } from './demo';
import { balanceAt, outside, post, type Place } from './ledger';
import { knownFile } from './media';
import { object, readAudience, readName, readPlan, whole } from './planCheck';
import { sendBack, settleActed, topUpIfLow } from './pay/incoming';
import { rulesToday } from './records';
import { isId, list, oneOf, Refused, text, yes, type Body } from './refused';

type EntryRow = { id: string; at: Date; kind: Entry['kind']; amount: number; paid_by: Entry['by'] | null; campaign: string | null; coming: boolean; failed: boolean };
/** Everything about a business that isn't a campaign or an entry. Kept together because nothing ever looks inside it on its own. */
type Rest = Omit<Kept, 'campaigns' | 'entries' | 'fee'>;
export const restOf = ({ bills, days, asked, group, auto, card, bank, billTo, learned }: Rest): Rest => ({ bills, days, asked, group, auto, card, bank, billTo, learned });

export async function loadKept(db: Db, id: string, fee: number): Promise<Kept> {
  const campaigns = await db.query<{ data: Campaign }>('select data from campaigns where business_id = $1 order by line desc', [id]);
  const entries = await db.query<EntryRow>('select id, at, kind, amount::float8 as amount, paid_by, campaign, coming, failed from business_entries where business_id = $1 order by line', [id]);
  const [records] = await db.query<{ data: Rest }>('select data from business_records where business_id = $1', [id]);
  return {
    ...nothingKept(fee),
    ...records?.data,
    fee,
    // The fee is fixed when a campaign is sent. Until then it follows today's price.
    campaigns: campaigns.map(({ data }) => (act.unsent(data) && data.fee !== fee ? { ...data, fee } : data)),
    entries: entries.map((e): Entry => ({ id: e.id, at: e.at.toISOString(), kind: e.kind, amount: e.amount, ...(e.paid_by && { by: e.paid_by }), ...(e.campaign && { campaign: e.campaign }), ...(e.coming && { coming: true }), ...(e.failed && { failed: true }) })),
  };
}

export const readyAt = (id: string, name: string): Place => ({ pot: 'unused', key: `business:${id}:ready`, name: `${name}, ready to spend` });
export const goingBackAt = (id: string, name: string): Place => ({ pot: 'sorting', key: `business:${id}:back`, name: `${name}, going back to them` });
export const freeAt = (campaign: string, name: string): Place => ({ pot: 'campaigns', key: `campaign:${campaign}:free`, name });
export const heldAt = (campaign: string, name: string): Place => ({ pot: 'campaigns', key: `campaign:${campaign}:held`, name: `${name}, promised to people` });
export const payer = (id: string, name: string): Place => ({ ...outside(id, `${name}’s card or bank`), key: `outside:business:${id}` });

type Elsewhere = 'fixed' | 'questioned' | 'settled';
/** Corrections and questioned payments write their own entry in the books. */
const words: Record<Exclude<Entry['kind'], Elsewhere>, (name: string, money: string, campaign: string) => [string, string]> = {
  added: (name, money) => [`${name} added ${money}`, 'It’s ready for them to spend.'],
  'topped-up': (name, money) => [`${name} topped up ${money}`, 'They asked us to add money when it runs low.'],
  setup: (_, money, c) => [`${money} set aside for ${c}`, 'A campaign’s whole budget is set aside when it’s sent.'],
  more: (_, money, c) => [`${money} more for ${c}`, 'They gave the campaign more money.'],
  back: (_, money, c) => [`${money} back from ${c}`, 'Nobody had been promised it, so it’s theirs to spend again.'],
  refund: (name, money) => [`${name} took out ${money}`, 'It’s on its way back to the card or bank it came from.'],
};

/** Writes one of a business's entries in our books. Money from a bank isn't there until it lands. */
async function book(db: Db, id: string, b: Business, e: Entry) {
  const { kind } = e;
  if (kind === 'fixed' || kind === 'questioned' || kind === 'settled') return;
  const { name } = b.company;
  const amount = Math.abs(e.amount);
  const money = formatMoney(amount);
  const [ready, back] = [readyAt(id, name), goingBackAt(id, name)];
  const campaign = b.campaigns.find((c) => c.id === e.campaign);
  const move = async (key: string, from: Place, to: Place, [title, why] = words[kind](name, money, campaign?.plan.name || 'a campaign')) =>
    post(db, { key: `business:${id}:${key}:${e.id}`, at: new Date(e.at), name: title, why, moves: [{ place: from, amount: -amount }, { place: to, amount }] });
  if (e.kind === 'refund') {
    await move('refund', ready, back);
    if (e.failed) await move('refund-failed', back, ready, [`${money} came back to ${name}`, 'The card or bank couldn’t take it.']);
    else if (!e.coming) await move('refunded', back, payer(id, name), [`${money} reached ${name}`, 'Their refund has landed.']);
  } else if (e.kind === 'added' || e.kind === 'topped-up') {
    if (!e.coming && !e.failed) await move('in', payer(id, name), ready);
  } else if (e.kind === 'back') await move('back', freeAt(e.campaign!, campaign!.plan.name), ready);
  else await move('aside', ready, freeAt(e.campaign!, campaign!.plan.name));
}

/** The page and the books are worked out in different ways. If they ever disagree, nothing is saved. */
async function mustAgree(db: Db, id: string, b: Business, changed: readonly Campaign[]) {
  const check = async (key: string, money: number) => {
    const booked = await balanceAt(db, key);
    if (booked !== money) throw new Error(`${key} is ${booked} in the books and ${money} on the page`);
  };
  await check(readyAt(id, '').key, readyToSpend(b));
  for (const c of changed) {
    // Nothing is set aside for one that hasn't been sent.
    await check(freeAt(c.id, '').key, act.unsent(c) ? 0 : freeIn(c));
    await check(heldAt(c.id, '').key, c.held.amount);
  }
}

/** Saves what a change made different, and writes the money in the books. */
export async function saveBusiness(db: Db, id: string, was: Business, b: Business, now: Date) {
  if (b === was) return;
  const before = new Map(was.campaigns.map((c) => [c.id, c]));
  const changed = b.campaigns.filter((c) => before.get(c.id) !== c);
  for (const c of [...changed].reverse()) {
    const saved = await db.query(
      `insert into campaigns (id, business_id, status, to_check, data, changed_at) values ($1, $2, $3, $4, $5::jsonb, $6)
       on conflict (id) do update set status = excluded.status, to_check = excluded.to_check, data = excluded.data, changed_at = excluded.changed_at where campaigns.business_id = excluded.business_id returning id`,
      [c.id, id, c.status, act.awaitingCheck(c), JSON.stringify(c), now],
    );
    // The id came from the page, and it belongs to somebody else's campaign.
    if (!saved.length) throw new Refused(409, 'That didn’t work. Try it again.');
  }
  const kept = new Set(b.campaigns.map((c) => c.id));
  for (const c of was.campaigns) if (!kept.has(c.id)) await db.query('delete from campaigns where id = $1 and business_id = $2', [c.id, id]);

  const known = new Map(was.entries.map((e) => [e.id, e]));
  for (const e of b.entries) {
    const old = known.get(e.id);
    if (old === e) continue;
    if (old) await db.query('update business_entries set coming = $2, failed = $3 where id = $1', [e.id, !!e.coming, !!e.failed]);
    else await db.query('insert into business_entries (id, business_id, at, kind, amount, paid_by, campaign, coming, failed) values ($1, $2, $3, $4, $5, $6, $7, $8, $9)', [e.id, id, e.at, e.kind, e.amount, e.by ?? null, e.campaign ?? null, !!e.coming, !!e.failed]);
    await book(db, id, b, e);
  }
  const rest = JSON.stringify(restOf(b));
  if (rest !== JSON.stringify(restOf(was))) await db.query('insert into business_records (business_id, data) values ($1, $2::jsonb) on conflict (business_id) do update set data = excluded.data', [id, rest]);
  await mustAgree(db, id, b, changed);
}

/** Locks the business, so two people in the same team are taken one at a time. */
export async function openBooks(db: Db, a: BusinessAccess, now: Date): Promise<Business> {
  await db.query('select 1 from businesses where id = $1 for update', [a.id]);
  const { terms } = await rulesToday(db, now);
  const b = together(a, await loadKept(db, a.id, terms.fee));
  // Campaigns start on their day, end on it, and stop when their money runs out.
  const next = act.keepUp(b, now);
  await saveBusiness(db, a.id, b, next, now);
  return next;
}

/** Campaigns start and end on their days even when nobody at the business is looking. */
export async function wakeCampaigns(db: Db, now: Date) {
  const due = await db.query<{ business_id: string }>(
    `select distinct business_id from campaigns where data->>'halted' is null and ((status = 'scheduled' and data->'plan'->>'starts' <= $1) or (status in ('running', 'paused') and data->'plan'->>'ends' < $1)) order by business_id limit 5`,
    [toDay(now)],
  );
  for (const { business_id } of due) {
    const a = await businessById(db, business_id);
    if (a) await openBooks(db, a, now);
  }
}

export type BusinessView = { business: BusinessAccess; kept: Kept };

/** Card, bank and tax details only go to people whose job is the money. Bills stay, because reports are worked out from them. */
const keptOf = ({ campaigns, entries, fee, ...b }: Business, role: Role): Kept => ({
  ...restOf(b),
  ...(!mayDo(role, 'money') && { card: null, bank: null, billTo: { name: '', tax: '', email: '' } }),
  campaigns: campaigns.map(hideFew),
  entries,
  fee,
});

/** Everything a business's pages show. */
export async function businessView(db: Db, userId: string, now: Date): Promise<BusinessView | null> {
  const business = await businessOf(db, userId);
  if (business) await settleActed(db, business.id, now);
  return business && { business, kept: await withSummaries(db, business.id, keptOf(await openBooks(db, business, now), business.role)) };
}

const cents = (v: unknown) => whole(v, 1, 10_000_000);
const newOne = (v: unknown) => {
  if (!isId(v)) throw new Refused(400, 'We couldn’t read that.');
  return v;
};
const one = (a: unknown[]): [string] => [readName(a[0])];

/** Reads what the page sent for each command. Nothing gets as far as the rules without this. */
const read: { [N in CommandName]: (a: unknown[]) => Args<N> } = {
  takeOut: () => [],
  giveTo: (a) => [readName(a[0]), cents(a[1])],
  start: one,
  pause: one,
  stop: one,
  takeBack: one,
  newDraft: (a) => [newOne(a[0]), a[1] === null ? null : readPlan(a[1])],
  copy: (a) => [readName(a[0]), newOne(a[1])],
  edit: (a) => [readName(a[0]), readPlan(a[1])],
  discardEdit: one,
  removeDraft: one,
  send: one,
  answerSuggestion: (a) => [readName(a[0]), oneOf(a[1], ['new', 'old'] as const)],
  saveGroup: (a) => [readAudience(a[0])],
  setAuto: (a) => {
    const v = object(a[0]);
    return [{ on: yes(v.on), below: whole(v.below, 5000, 200_000) }];
  },
  setBillTo: (a) => {
    const v = object(a[0]);
    const email = text(v.email, 120);
    if (contactProblem({ kind: 'email', value: email })) throw new Refused(400, 'That email doesn’t look right.');
    return [{ name: text(v.name, 80, 'Add a company name', 1), tax: text(v.tax, 40), email }];
  },
};

const mostCampaigns = 200;
/** What a business we've said no to can't do. It can still stop things and take its money out. */
const needsGoodName: CommandName[] = ['giveTo', 'start', 'send', 'newDraft', 'copy'];

export async function doBusiness(db: Db, userId: string, body: Body, now: Date) {
  const a = await businessOf(db, userId);
  if (!a?.joined) throw new Refused(403, 'Finish setting up your business first.');
  const name = oneOf(body.name, Object.keys(commands) as CommandName[]);
  const args: unknown[] = read[name](list(body.args, 2));
  const { may, run } = commands[name] as unknown as { may: (...args: unknown[]) => Parameters<typeof mayDo>[1]; run: (b: Business, now: Date, ...args: unknown[]) => Business | null };
  if (!mayDo(a.role, may(...args))) throw new Refused(403, `Your job here doesn’t include that. Ask ${a.owner.name || 'the owner'}.`, 'role');
  if (a.checks.refused && needsGoodName.includes(name)) throw new Refused(409, 'We’ve stopped this business from running ads. Write to us if that’s wrong.');
  await settleActed(db, a.id, now);
  if (name === 'takeOut') return sendBack(db, a, now);
  const was = await openBooks(db, a, now);
  if ((name === 'newDraft' || name === 'copy') && was.campaigns.length >= mostCampaigns) throw new Refused(409, 'That’s as many campaigns as one business can have.');
  if (name === 'newDraft' || name === 'edit') {
    // What the page says about a file is only a name for it. We go by what we found inside.
    const plan = args[1] as Plan | null;
    if (plan?.file?.id) args[1] = { ...plan, file: await knownFile(db, a.id, plan.file) };
  }
  // SAMPLE campaigns have a file name and nothing behind it. A hosted copy only takes real ones.
  if (name === 'send' && !isDemo()) {
    const c = act.find(was, args[0] as string);
    if (c && !act.workingPlan(c).file?.id) throw new Refused(409, 'Add your ad first', 'rule');
  }
  const next = run(was, now, ...args);
  if (!next) throw new Refused(409, 'That can’t be done now. This page is up to date again.', 'rule');
  await saveBusiness(db, a.id, was, next, now);
  // Nothing's charged for moving a slider, only once money has really left the wallet.
  if (name === 'giveTo' || name === 'send') await topUpIfLow(db, next, a.id, now);
}
