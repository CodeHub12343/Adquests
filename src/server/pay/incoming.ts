import * as act from '@/features/business/actions';
import { readyToSpend } from '@/features/business/money';
import { mayDo } from '@/features/business/team';
import type { BusinessAccess } from '@/features/business/access';
import type { Business } from '@/features/business/types';
import type { Cents } from '@/lib/money';
import { formatMoney } from '@/lib/money';
import { newId } from '@/lib/newId';
import { businessById, businessOf } from '../businesses';
import { openBooks, payer, readyAt, saveBusiness } from '../campaigns';
import type { Db } from '../db';
import { balanceAt, outside, post, type Place } from '../ledger';
import { whole } from '../planCheck';
import { rulesToday } from '../records';
import { isId, oneOf, Refused, type Body } from '../refused';
import { CompanySaid, payCompany, type Back, type In, type PayCompany, type Question, type Way } from './company';

/**
 * Money from businesses: paying in, topping up, going back, and banks asking questions. The payment company is always
 * asked outside a change to our records, and what it says is then saved in one go.
 */

type Payment = { id: string; business_id: string; kind: 'added' | 'topped-up'; paid_by: Way; amount: number; state: 'new' | 'open' | 'coming' | 'paid' | 'failed'; theirs: string | null; charge: string | null; made_at: Date };
const payment = 'id, business_id, kind, paid_by, amount::float8 as amount, state, theirs, charge, made_at';
type Refund = { id: string; payment: string; amount: number; state: 'new' | 'coming' | 'done' | 'failed'; theirs: string | null; turn: number; made_at: Date };
const refund = 'id, payment, amount::float8 as amount, state, theirs, turn, made_at';

const later = (now: Date, seconds: number) => new Date(now.getTime() + seconds * 1000);
/** Often at first, then less and less. Their messages usually get here long before we look. */
export const nextLook = (from: Date, now: Date) => later(now, Math.min(6 * 3600, Math.max(20, (now.getTime() - from.getTime()) / 4000)));
export const nobody = () => new Refused(503, 'We’re still setting up payments. Your money’s safe here.');

/** What goes wrong with one thing never stops the others. The practice company shares our records, so there it has to. */
export async function each<T>(company: PayCompany, rows: T[], work: (row: T) => Promise<void>) {
  for (const row of rows) {
    try {
      await work(row);
    } catch (e) {
      if (company.acted) throw e;
      console.error(e);
    }
  }
}

async function change(t: Db, business: string, now: Date, make: (b: Business) => Business | Promise<Business>): Promise<void> {
  const a = await businessById(t, business);
  if (!a) throw new Error(`Business ${business} has no owner`);
  const was = await openBooks(t, a, now);
  await saveBusiness(t, a.id, was, await make(was), now);
}

/** What a business owes us, after a bank took back money it had already spent. */
const owedAt = (id: string, name: string): Place => outside(`owed:${id}`, `Owed to us by ${name}`);
export const owedBy = async (db: Db, business: string): Promise<Cents> => Math.max(0, -(await balanceAt(db, owedAt(business, '').key)));

export async function mayPay(db: Db, userId: string): Promise<BusinessAccess> {
  const a = await businessOf(db, userId);
  if (!a?.joined) throw new Refused(403, 'Finish setting up your business first.');
  if (!mayDo(a.role, 'money')) throw new Refused(403, `Your job here doesn’t include that. Ask ${a.owner.name || 'the owner'}.`, 'role');
  return a;
}

/** Opens the company's own page for paying. Nothing's added until the company says it has the money. */
export async function startPayment(db: Db, userId: string, body: Body, now: Date, origin: string): Promise<{ url: string }> {
  if (!isId(body.id)) throw new Refused(400, 'We couldn’t read that.');
  const id = body.id;
  const amount = whole(body.amount, act.leastAdded, act.mostAdded);
  const by = oneOf(body.by, ['card', 'bank'] as const);
  const a = await mayPay(db, userId);
  if (a.checks.refused) throw new Refused(409, 'We’ve stopped this business from running ads. Write to us if that’s wrong.');
  if ((await rulesToday(db, now)).off.deposits) throw new Refused(409, 'Adding money is switched off for a little while. Try again later.');
  const company = payCompany(db, now);
  if (!company) throw nobody();

  const known = await db.tx(async (t) => {
    await t.query('select 1 from businesses where id = $1 for update', [a.id]);
    const [old] = await t.query<Payment & { url: string | null }>(`select ${payment}, url from payments where id = $1`, [id]);
    if (old && (old.business_id !== a.id || !['new', 'open'].includes(old.state) || old.amount !== amount || old.paid_by !== by)) throw new Refused(409, 'That payment has already been dealt with. Start again from your wallet.');
    if (old?.url) return { url: old.url, customer: null };
    if (!old) await t.query(`insert into payments (id, business_id, company, kind, paid_by, amount, made_at, look_at) values ($1, $2, $3, 'added', $4, $5, $6, $7)`, [id, a.id, company.name, by, amount, now, later(now, 60)]);
    const [p] = await t.query<{ customer: string }>('select customer from business_payers where business_id = $1 and company = $2', [a.id, company.name]);
    return { url: null, customer: p?.customer ?? null };
  });
  if (known.url) return { url: known.url };

  try {
    const page = await company.startIn({ ref: id, amount, by, business: { id: a.id, name: a.company.name, email: a.owner.email }, customer: known.customer, back: `${origin}/business/wallet?paid=${id}` });
    await db.tx(async (t) => {
      await t.query('insert into business_payers (business_id, company, customer) values ($1, $2, $3) on conflict (business_id, company) do nothing', [a.id, company.name, page.customer]);
      await t.query(`update payments set theirs = $2, url = $3, state = 'open' where id = $1 and state = 'new'`, [id, page.id, page.url]);
    });
    return { url: page.url };
  } catch (e) {
    if (!(e instanceof CompanySaid)) throw e;
    console.error(e);
    throw new Refused(502, 'We couldn’t open the payment page. Nothing was charged. Try again in a minute.');
  }
}

/** Saves where a payment has got to. Doing it twice, or late, changes nothing. */
async function applyIn(db: Db, company: PayCompany, id: string, said: In, now: Date) {
  await db.tx(async (t) => {
    const [where] = await t.query<{ business_id: string }>('select business_id from payments where id = $1', [id]);
    if (!where) return;
    // The business is always locked first, so two changes can't wait for each other.
    await t.query('select 1 from businesses where id = $1 for update', [where.business_id]);
    const [p] = await t.query<Payment>(`select ${payment} from payments where id = $1 for update`, [id]);
    if (!p || p.state === 'paid' || p.state === 'failed') return;
    const { business_id, amount, paid_by: by, kind } = p;
    if (said.state === 'open') return void (await t.query('update payments set look_at = $2 where id = $1', [id, nextLook(p.made_at, now)]));
    if (said.state === 'coming') {
      if (p.state !== 'coming') await change(t, business_id, now, (b) => act.moneyIn(b, { id, kind, amount, by, coming: true }, now));
      return void (await t.query(`update payments set state = 'coming', look_at = $2 where id = $1`, [id, nextLook(p.made_at, now)]));
    }
    if (said.state === 'failed') {
      // Someone whose card was turned down on the payment page has already been told there.
      if (p.state === 'coming' || kind === 'topped-up') await change(t, business_id, now, (b) => act.moneyFailed(b, { id, kind, amount, by }, now));
      return void (await t.query(`update payments set state = 'failed', why = $2 where id = $1`, [id, said.why]));
    }
    if (said.amount !== amount) throw new Error(`Payment ${id} was for ${amount}, but ${company.name} took ${said.amount}`);
    await change(t, business_id, now, (b) => act.moneyIn({ ...b, ...(said.last4 && { [by]: said.last4 }) }, { id, kind, amount, by }, now));
    await t.query(`update payments set state = 'paid', charge = $2, fee = $3, paid_at = $4 where id = $1`, [id, said.charge, said.fee, said.at ?? now]);
    if (said.card) await t.query('update business_payers set card = $3 where business_id = $1 and company = $2', [business_id, company.name, said.card]);
    await collect(t, business_id, now);
  });
}

type Only = { business?: string; id?: string };

/** Looks at every payment that's due, and charges any top-ups that are waiting. */
export async function settleIn(db: Db, company: PayCompany, now: Date, only: Only = {}) {
  // Moving the time on is what stops two copies of the app doing the same one.
  const due = await db.query<Payment>(
    `update payments set look_at = $2 where id in (select id from payments where company = $1 and state in ('new', 'open', 'coming') and ($3 or look_at <= $4) and ($5::uuid is null or business_id = $5::uuid) and ($6::text is null or id = $6::text) order by line limit 50 for update skip locked) returning ${payment}`,
    [company.name, later(now, 120), company.acted || !!only.id, now, only.business ?? null, only.id ?? null],
  );
  await each(company, due, async (p) => {
    try {
      let theirs = p.theirs;
      if (!theirs && p.kind === 'topped-up') {
        const [who] = await db.query<{ customer: string; card: string | null }>('select customer, card from business_payers where business_id = $1 and company = $2', [p.business_id, company.name]);
        if (!company.acted && !who?.card) return await applyIn(db, company, p.id, { state: 'failed', why: 'There’s no saved card.' }, now);
        theirs = (await company.charge({ ref: p.id, amount: p.amount, customer: who?.customer ?? '', card: who?.card ?? '' })).id;
        await db.query(`update payments set theirs = $2, state = 'open' where id = $1 and state = 'new'`, [p.id, theirs]);
      }
      // The payment page never opened, so there was nothing to pay on.
      if (!theirs) return p.made_at < later(now, -3600) ? await applyIn(db, company, p.id, { state: 'failed', why: 'The payment page didn’t open.' }, now) : undefined;
      await applyIn(db, company, p.id, await company.seeIn(theirs), now);
    } catch (e) {
      if (e instanceof CompanySaid && e.kind === 'no' && !p.theirs) return applyIn(db, company, p.id, { state: 'failed', why: e.message }, now);
      if (!(e instanceof CompanySaid)) throw e;
      console.error(e);
      await db.query('update payments set look_at = $2 where id = $1', [p.id, nextLook(p.made_at, now)]);
    }
  });
}

/** Asks for one top-up when money runs low. There's never a second while the first is on its way. */
export async function topUpIfLow(t: Db, b: Business, business: string, now: Date) {
  if (!act.runsLow(b) || (await rulesToday(t, now)).off.deposits) return;
  const company = payCompany(t, now);
  if (!company) return;
  const [going] = await t.query(`select 1 from payments where business_id = $1 and kind = 'topped-up' and state in ('new', 'open', 'coming')`, [business]);
  if (going) return;
  const id = newId();
  await t.query(`insert into payments (id, business_id, company, kind, paid_by, amount, made_at, look_at) values ($1, $2, $3, 'topped-up', 'card', $4, $5, $5)`, [id, business, company.name, act.topUpBy, now]);
  if (company.acted) await settleIn(t, company, now, { id });
}

const asking = async (db: Db, business: string) => (await db.query(`select 1 from questioned q join payments p on p.id = q.payment where p.business_id = $1 and q.state = 'open'`, [business])).length > 0;

/** Sends everything nobody's been promised back to the cards and banks it came from, newest first. */
export async function sendBack(t: Db, a: BusinessAccess, now: Date) {
  const company = payCompany(t, now);
  if (!company) throw nobody();
  const b = await openBooks(t, a, now);
  if ((await asking(t, a.id)) || (await owedBy(t, a.id)) > 0) throw new Refused(409, 'A bank is asking about one of your payments, so nothing can be sent back until that’s sorted out. Write to us if you need a hand.');
  let left = readyToSpend(b);
  if (left <= 0) throw new Refused(409, 'There’s nothing to send back.', 'rule');
  const from = await t.query<{ id: string; paid_by: Way; left: number }>(
    `select p.id, p.paid_by, (p.amount - p.sent_back - coalesce((select sum(q.amount) from questioned q where q.payment = p.id and q.state <> 'won'), 0))::float8 as left from payments p
     where p.business_id = $1 and p.company = $2 and p.state = 'paid' order by p.line desc for update of p`,
    [a.id, company.name],
  );
  const parts: act.Part[] = [];
  for (const p of from) {
    const amount = Math.min(left, p.left);
    if (amount <= 0) continue;
    left -= amount;
    const id = newId();
    parts.push({ id, amount, by: p.paid_by });
    await t.query('insert into refunds (id, payment, amount, made_at, look_at) values ($1, $2, $3, $4, $4)', [id, p.id, amount, now]);
    await t.query('update payments set sent_back = sent_back + $2 where id = $1', [p.id, amount]);
  }
  if (!parts.length) throw new Refused(409, 'We can’t send this back by ourselves. Write to us and a person will do it.', 'rule');
  await saveBusiness(t, a.id, b, act.takeOutParts(b, parts, now), now);
  if (company.acted) await settleBack(t, company, now, { business: a.id });
}

async function applyBack(db: Db, id: string, said: Back, now: Date) {
  if (said.state === 'coming') return;
  await db.tx(async (t) => {
    const [where] = await t.query<{ business_id: string }>('select p.business_id from refunds r join payments p on p.id = r.payment where r.id = $1', [id]);
    if (!where) return;
    await t.query('select 1 from businesses where id = $1 for update', [where.business_id]);
    const [r] = await t.query<Refund>(`select ${refund} from refunds where id = $1 for update`, [id]);
    if (!r || r.state === 'failed' || r.state === said.state) return;
    // One that got there can still be sent back by the bank a few days later.
    await change(t, where.business_id, now, (b) => (said.state === 'done' ? act.landed(b, id) : act.refundFailed(b, id)));
    await t.query('update refunds set state = $2, why = $3 where id = $1', [id, said.state, said.state === 'failed' ? said.why : null]);
    if (said.state === 'failed') await t.query('update payments set sent_back = sent_back - $2 where id = $1', [r.payment, r.amount]);
  });
}

/** Starts refunds that are waiting, and looks at the ones on their way. */
export async function settleBack(db: Db, company: PayCompany, now: Date, only: Only = {}) {
  const due = await db.query<Refund & { charge: string }>(
    `update refunds r set look_at = $2 from payments p where p.id = r.payment and r.id in (select x.id from refunds x join payments y on y.id = x.payment where y.company = $1 and (x.state in ('new', 'coming') or x.id = $6::text) and ($3 or x.look_at <= $4) and ($5::uuid is null or y.business_id = $5::uuid) and ($6::text is null or x.id = $6::text) order by x.made_at limit 50 for update of x skip locked)
     returning r.id, r.payment, r.amount::float8 as amount, r.state, r.theirs, r.turn, r.made_at, p.charge`,
    [company.name, later(now, 120), company.acted || !!only.id, now, only.business ?? null, only.id ?? null],
  );
  await each(company, due, async (r) => {
    try {
      let theirs = r.theirs;
      if (!theirs) {
        theirs = (await company.startBack({ ref: r.id, turn: r.turn, charge: r.charge, amount: r.amount })).id;
        await db.query(`update refunds set theirs = $2, state = 'coming' where id = $1 and state = 'new'`, [r.id, theirs]);
      }
      await applyBack(db, r.id, await company.seeBack(theirs), now);
      await db.query('update refunds set look_at = $2 where id = $1', [r.id, nextLook(r.made_at, now)]);
    } catch (e) {
      if (!(e instanceof CompanySaid)) throw e;
      if (e.kind === 'no' && !r.theirs) return applyBack(db, r.id, { state: 'failed', why: e.message }, now);
      console.error(e);
      // The same name for the same try, so a try we lost sight of can't be paid twice.
      await db.query('update refunds set look_at = $2, turn = turn + $3, why = $4 where id = $1', [r.id, nextLook(r.made_at, now), e.kind === 'short' || r.made_at < later(now, -3600) ? 1 : 0, e.message]);
    }
  });
}

/** Takes what's owed out of money that's ready, before it can be spent again. */
async function collect(t: Db, business: string, now: Date) {
  const owed = await owedBy(t, business);
  if (!owed) return;
  await change(t, business, now, async (b) => {
    const amount = Math.min(owed, readyToSpend(b));
    if (amount <= 0) return b;
    const id = newId();
    const { name } = b.company;
    await post(t, { key: `owed:${id}`, at: now, name: `${name} paid back ${formatMoney(amount)}`, why: 'A bank had taken back money they’d already spent.', moves: [{ place: readyAt(business, name), amount: -amount }, { place: owedAt(business, name), amount }] });
    return act.questioned(b, id, -amount, now);
  });
}

/** A bank has taken a payment back while it decides, or has decided. What's left is held, and nothing new starts. */
export async function applyQuestion(db: Db, company: PayCompany, id: string, said: Question, now: Date) {
  await db.tx(async (t) => {
    const [p] = await t.query<Payment>(`select ${payment} from payments where company = $1 and charge = $2`, [company.name, said.charge]);
    if (!p) throw new Error(`${company.name} asked about ${said.charge}, and we don’t know that payment`);
    await t.query('select 1 from businesses where id = $1 for update', [p.business_id]);
    const [was] = await t.query<{ state: Question['state']; amount: number; taken: number }>('select state, amount::float8 as amount, taken::float8 as taken from questioned where id = $1 for update', [id]);
    if (!was) {
      if (!said.taken || said.state === 'won') return;
      await change(t, p.business_id, now, async (b) => {
        const { name } = b.company;
        const taken = Math.min(said.amount, Math.max(0, readyToSpend(b)));
        await post(t, { key: `question:${id}`, at: now, name: `A bank took back ${formatMoney(said.amount)} from ${name}`, why: taken < said.amount ? 'They told their bank it wasn’t them. Some was already spent, so they owe us that.' : 'They told their bank it wasn’t them.', moves: [{ place: readyAt(p.business_id, name), amount: -taken }, { place: owedAt(p.business_id, name), amount: taken - said.amount }, { place: payer(p.business_id, name), amount: said.amount }] });
        await t.query('insert into questioned (id, payment, amount, taken, state, at, ended_at) values ($1, $2, $3, $4, $5, $6, $7)', [id, p.id, said.amount, taken, said.state, now, said.state === 'lost' ? now : null]);
        return taken ? act.questioned(b, id, -taken, now) : b;
      });
      await t.query('update businesses set stopped = true where id = $1', [p.business_id]);
      await t.query('update payments set fee = fee + $2 where id = $1', [p.id, said.fee]);
      return;
    }
    if (was.state !== 'open' || said.state === 'open') return;
    await t.query('update questioned set state = $2, ended_at = $3 where id = $1', [id, said.state, now]);
    if (said.state === 'lost') return;
    await change(t, p.business_id, now, async (b) => {
      const { name } = b.company;
      // They may have paid some of it back since, so only what's still owed is wiped.
      const wiped = Math.min(was.amount - was.taken, await owedBy(t, p.business_id));
      const back = was.amount - wiped;
      await post(t, { key: `answer:${id}`, at: now, name: `${formatMoney(was.amount)} came back for ${name}`, why: 'Their bank decided the payment was real.', moves: [{ place: payer(p.business_id, name), amount: -was.amount }, { place: owedAt(p.business_id, name), amount: wiped }, { place: readyAt(p.business_id, name), amount: back }] });
      return back ? act.questioned(b, `${id}:back`, back, now) : b;
    });
  });
}

export async function lookAtQuestion(db: Db, company: PayCompany, id: string, now: Date) {
  await applyQuestion(db, company, id, await company.seeQuestion(id), now);
}

/** Everything that's happened to one business's money at the practice company, just before anyone looks at it. */
export async function settleActed(t: Db, business: string, now: Date) {
  const company = payCompany(t, now);
  if (!company?.acted) return;
  await settleIn(t, company, now, { business });
  await settleBack(t, company, now, { business });
}

/** When someone comes back from the payment page. It says what happened, in words for the page. */
export async function lookAtPayment(db: Db, userId: string, id: unknown, now: Date): Promise<{ state: Payment['state']; amount: Cents; by: Way; why: string | null }> {
  const a = await mayPay(db, userId);
  const company = payCompany(db, now);
  const find = async () => (await db.query<{ state: Payment['state']; amount: number; by: Way; why: string | null }>('select state, amount::float8 as amount, paid_by as by, why from payments where id = $1 and business_id = $2', [id, a.id]))[0];
  if (!isId(id) || !(await find())) throw new Refused(404, 'We can’t find that payment.');
  if (company) await settleIn(db, company, now, { id });
  return (await find())!;
}
