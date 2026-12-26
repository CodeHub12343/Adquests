import Stripe from 'stripe';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { readyToSpend, whereMoneyIs } from '@/features/business/money';
import type { Business } from '@/features/business/types';
import { businessView, doBusiness } from '../campaigns';
import { oneKindOfMoney, type Db } from '../db';
import { balanceAt, outside, post, reconcile } from '../ledger';
import { rulesToday } from '../records';
import { adminRecords } from '../staff';
import { passIdCheck, standingOf } from '../standing';
import { refusal, testDb } from '../testing';
import { addPayee, askToWithdraw, walletAt } from '../wallets';
import { checkMoney } from './check';
import { payCompany, type PayCompany } from './company';
import { lookAtPayment, settleBack, settleIn, startPayment, topUpIfLow } from './incoming';
import { lookAtMyPayee, payeePage, settleOut } from './outgoing';
import { hear } from './rounds';
import { standIn, type StandIn } from './standIn';

let db: Db;
let theirs: StandIn;
let company: PayCompany;
let now = new Date('2026-12-24T12:00:00Z');
const wait = (seconds: number) => (now = new Date(now.getTime() + seconds * 1000));
beforeAll(async () => {
  [db, theirs] = await Promise.all([testDb(), standIn()]);
  theirs.state.now = () => now;
  await rulesToday(db, now);
}, 60_000);
afterAll(async () => {
  await theirs.close();
  await db.close();
});
beforeEach(() => {
  vi.stubEnv('PAYMENOW_DEMO', 'on');
  vi.stubEnv('PAYMENOW_PAY', 'stripe');
  vi.stubEnv('STRIPE_SECRET_KEY', 'sk_test_standin');
  vi.stubEnv('STRIPE_WEBHOOK_SECRET', 'whsec_old, whsec_new');
  vi.stubEnv('STRIPE_API_HOST', theirs.host);
  vi.spyOn(console, 'error').mockImplementation(() => {});
  company = payCompany(db, now)!;
});
afterEach(() => void vi.restoreAllMocks());

let made = 0;
async function shop() {
  const user = crypto.randomUUID();
  const email = `stripe${made++}@shop.example`;
  await db.query('insert into users (id) values ($1)', [user]);
  await db.query(`insert into contacts (kind, value, user_id, confirmed_at) values ('email', $1, $2, now())`, [email, user]);
  const [b] = await db.query<{ id: string }>(`insert into businesses (name, owner_name, owner_email, joined_at, website_checked, id_checked, passed_at) values ('Kettle', 'Clara', $1, now(), true, true, now()) returning id`, [email]);
  await db.query(`insert into business_members (business_id, user_id, name, email, role, joined_at) values ($1, $2, 'Clara', $3, 'owner', now())`, [b!.id, user, email]);
  return { user, id: b!.id };
}
const look = async (user: string) => (await db.tx((t) => businessView(t, user, now)))!.kept as unknown as Business;
const ready = (id: string) => balanceAt(db, `business:${id}:ready`);
const page = async (id: string) => (await db.query<{ theirs: string }>('select theirs from payments where id = $1', [id]))[0]!.theirs;
async function start(user: string, amount: number, by: 'card' | 'bank' = 'card') {
  const id = crypto.randomUUID();
  const { url } = await startPayment(db, user, { id, amount, by }, now, 'https://app.example');
  return { id, url, session: await page(id) };
}
async function paid(user: string, amount: number, by: 'card' | 'bank' = 'card') {
  const p = await start(user, amount, by);
  const pi = theirs.pay(p.session);
  await lookAtPayment(db, user, p.id, now);
  return { ...p, pi };
}
const made_ = (kind: string) => theirs.all(kind).length;

describe('paying in through Stripe', () => {
  it('opens a page for the right amount and believes only what Stripe says', async () => {
    const { user, id } = await shop();
    const p = await start(user, 6000);
    expect(p.url).toBe(`https://checkout.example/${p.session}`);
    const asked = theirs.calls.findLast((c) => c.path === '/v1/checkout/sessions')!;
    expect(asked.form).toMatchObject({ mode: 'payment', client_reference_id: p.id, 'line_items[0][price_data][unit_amount]': '6000', 'line_items[0][price_data][currency]': 'usd', success_url: `https://app.example/business/wallet?paid=${p.id}` });
    expect(asked.key).toBe(`in:${p.id}`);
    expect((await lookAtPayment(db, user, p.id, now)).state).toBe('open');
    theirs.pay(p.session);
    expect((await lookAtPayment(db, user, p.id, now)).state).toBe('paid');
    expect([await ready(id), (await look(user)).card]).toEqual([6000, '4242']);
    expect(await db.query('select fee::int as fee from payments where id = $1', [p.id])).toEqual([{ fee: 204 }]);
  });

  it('never adds a different amount from the one asked for', async () => {
    const { user, id } = await shop();
    const p = await start(user, 6000);
    Object.assign(theirs.pay(p.session), { amount_received: 60 });
    await lookAtPayment(db, user, p.id, now);
    expect([await ready(id), (await db.query<{ state: string }>('select state from payments where id = $1', [p.id]))[0]!.state]).toEqual([0, 'open']);
    // Put right, so the daily check below has only its own surprises.
    theirs.things.get(String(theirs.things.get(p.session)!.payment_intent))!.amount_received = 6000;
    await lookAtPayment(db, user, p.id, now);
  });

  it('lets someone whose card was turned down try another on the same page', async () => {
    const { user, id } = await shop();
    const p = await start(user, 6000);
    const pi = theirs.things.get(String(theirs.things.get(p.session)!.payment_intent))!;
    const said = company.read(...signed('payment_intent.payment_failed', pi));
    for (const h of said) await hear(db, company, h, now);
    expect((await lookAtPayment(db, user, p.id, now)).state).toBe('open');
    theirs.pay(p.session);
    await lookAtPayment(db, user, p.id, now);
    expect(await ready(id)).toBe(6000);
  });

  it('waits for bank money to land', async () => {
    const { user, id } = await shop();
    const p = await start(user, 9000, 'bank');
    const pi = theirs.pay(p.session, false);
    await lookAtPayment(db, user, p.id, now);
    expect([await ready(id), (await look(user)).entries[0]?.coming]).toEqual([0, true]);
    theirs.land(pi);
    wait(7 * 3600);
    await settleIn(db, company, now);
    expect([await ready(id), (await look(user)).entries.length]).toEqual([9000, 1]);
  });

  it('charges a saved card once when the answer gets lost, even after a day', async () => {
    const { user, id } = await shop();
    await paid(user, 6000);
    const before = made_('pi');
    theirs.lose.set('POST /v1/payment_intents', 2);
    const low = { ...(await look(user)), auto: { on: true, below: 100_000 } };
    await db.tx((t) => topUpIfLow(t, low, id, now));
    await db.tx((t) => topUpIfLow(t, low, id, now));
    await settleIn(db, company, now);
    expect(await ready(id)).toBe(6000);
    theirs.forgetKeys();
    wait(2 * 86_400);
    await settleIn(db, company, now);
    expect(made_('pi')).toBe(before + 1);
    expect((await look(user)).entries.filter((e) => e.kind === 'topped-up')).toHaveLength(1);
  });

  it('stops topping up when the card is turned down', async () => {
    const { user, id } = await shop();
    await paid(user, 6000);
    await db.tx((t) => doBusiness(t, user, { name: 'setAuto', args: [{ on: true, below: 60_000 }] }, now));
    theirs.refuse.set('POST /v1/payment_intents', { code: 'card_declined', message: 'Your card was declined.', status: 402 });
    await db.tx(async (t) => topUpIfLow(t, await look0(t, user), id, now));
    await settleIn(db, company, now);
    const b = await look(user);
    expect([await ready(id), b.auto.on, b.entries.at(-1)!.failed]).toEqual([6000, false, true]);
  });

  it('says so when Stripe can’t be reached, and charges nothing', async () => {
    const { user } = await shop();
    theirs.lose.set('POST /v1/customers', 2);
    expect(await refusal(startPayment(db, user, { id: crypto.randomUUID(), amount: 6000, by: 'card' }, now, 'https://app.example'))).toMatch('Nothing was charged');
  });
});
const look0 = async (t: Db, user: string) => (await businessView(t, user, now))!.kept as unknown as Business;

describe('sending money back through Stripe', () => {
  it('sends each part once, and puts back what fails', async () => {
    const { user, id } = await shop();
    await paid(user, 6000);
    theirs.lose.set('POST /v1/refunds', 2);
    const before = made_('re');
    await db.tx((t) => doBusiness(t, user, { name: 'takeOut', args: [] }, now));
    await settleBack(db, company, now);
    theirs.forgetKeys();
    wait(2 * 86_400);
    await settleBack(db, company, now);
    expect(made_('re')).toBe(before + 1);
    const r = theirs.all('re')[0]!;
    r.status = 'failed';
    for (let i = 0; i < 2; i++) await hear(db, company, { what: 'back', id: r.id }, now);
    expect([await ready(id), whereMoneyIs(await look(user)).back]).toEqual([6000, 0]);
    theirs.line('refund_failure', r.id, 6000);
  });
});

describe('a bank questioning a Stripe payment', () => {
  it('takes it once, and gives it back when they win', async () => {
    const { user, id } = await shop();
    const p = await paid(user, 6000);
    const d = theirs.add({ id: theirs.id('du'), object: 'dispute', charge: p.pi.latest_charge, amount: 6000, status: 'needs_response', balance_transactions: [{ amount: -6000, fee: 1500 }] });
    for (let i = 0; i < 3; i++) await hear(db, company, { what: 'question', id: d.id }, now);
    expect([await ready(id), readyToSpend(await look(user))]).toEqual([0, 0]);
    d.status = 'won';
    for (let i = 0; i < 2; i++) await hear(db, company, { what: 'question', id: d.id }, now);
    expect([await ready(id), readyToSpend(await look(user))]).toEqual([6000, 6000]);
  });

  it('is found by the daily check when the message never came', async () => {
    const { user, id } = await shop();
    const p = await paid(user, 6000);
    theirs.add({ id: theirs.id('du'), object: 'dispute', charge: p.pi.latest_charge, amount: 6000, status: 'needs_response', balance_transactions: [{ amount: -6000, fee: 1500 }] });
    await checkMoney(db, company, now);
    expect(await ready(id)).toBe(0);
  });
});

async function person(amount: number) {
  const id = crypto.randomUUID();
  await db.query('insert into users (id) values ($1)', [id]);
  await db.query(`insert into profiles (user_id, name, birthday, country, settings, security, agreed_at, joined_at) values ($1, 'Remi', '1990-01-01', 'United States', '{}', '{}', now(), now())`, [id]);
  await db.tx(async (t) => {
    await t.query(`insert into rewards (id, user_id, amount, at, ad, step) values ($1, $2, $3, $4, 'orsa-one', 'watch')`, [`rich:${id}:0`, id, amount, now]);
    await post(t, { key: `rich:${id}`, at: now, name: 'Test money', why: 'Test', moves: [{ place: outside('test', 'Test'), amount: -amount }, { place: await walletAt(t, id), amount }] });
  });
  return id;
}
/** Someone who's finished Stripe's page, with a bank account there. */
async function banked(amount: number) {
  const who = await person(amount);
  await payeePage(db, who, now, 'https://app.example/back');
  const [a] = await db.query<{ account: string }>('select account from pay_accounts where user_id = $1', [who]);
  const account = theirs.things.get(a!.account)!;
  Object.assign(account, { payouts_enabled: true, details_submitted: true, capabilities: { transfers: 'active' }, requirements: { currently_due: [] }, external_accounts: { data: [{ id: theirs.id('ba'), object: 'bank_account', last4: '6789', status: 'new', fingerprint: `fp_${who}` }] } });
  await lookAtMyPayee(db, who, now);
  const { wallet } = await db.tx((t) => standingOf(t, who, now));
  return { who, account, to: wallet.accounts[0]!.id };
}
async function withdraw(who: string, amount: number, to: string) {
  const id = crypto.randomUUID();
  await db.tx((t) => askToWithdraw(t, who, { id, amount, to }, now));
  return id;
}
const state = async (id: string) => (await db.query<{ sent: boolean; arrived: boolean; returned: boolean; sending: boolean; why: string | null; trouble: string | null; undone: string | null }>('select sent_at is not null as sent, arrived_at is not null as arrived, returned_at is not null as returned, sending_at is not null as sending, why, trouble, undone from withdrawals where id = $1', [id]))[0]!;
const wallet = (who: string) => balanceAt(db, `person:${who}:wallet`);

describe('paying people through Stripe', () => {
  it('needs their page to be finished, and won’t take a bank number or an ID from us', async () => {
    const who = await person(20_000);
    expect((await db.tx((t) => standingOf(t, who, now))).pay).toBe('away');
    expect(await refusal(db.tx((t) => passIdCheck(t, who)))).not.toBe('allowed');
    expect(await refusal(db.tx((t) => addPayee(t, who, { id: crypto.randomUUID(), last4: '4821' })))).not.toBe('allowed');
    const { url } = await payeePage(db, who, now, 'https://app.example/back');
    expect(url).toMatch('https://connect.example/acct_');
    await lookAtMyPayee(db, who, now);
    const s = await db.tx((t) => standingOf(t, who, now));
    expect([s.progress.idChecked, s.wallet.accounts]).toEqual([false, []]);
    expect(theirs.calls.filter((c) => c.path === '/v1/accounts' && c.key === `account:${who}`)).toHaveLength(1);
  });

  it('sends after its wait, once, to the right person’s bank', async () => {
    const { who, account, to } = await banked(20_000);
    const id = await withdraw(who, 15_000, to);
    await settleOut(db, now, company);
    expect((await state(id)).sent).toBe(false);
    wait(130);
    await Promise.all([settleOut(db, now, company), settleOut(db, now, company)]);
    const [t] = theirs.all('tr').filter((x) => x.transfer_group === id);
    const out = theirs.all('po').filter((p) => (p.metadata as { ref: string }).ref === id);
    expect([t!.amount, t!.destination, out.length, out[0]!.account, out[0]!.method]).toEqual([15_000, account.id, 1, account.id, 'standard']);
    expect([await wallet(who), (await state(id)).arrived]).toEqual([5000, false]);
    out[0]!.status = 'paid';
    for (let i = 0; i < 2; i++) await hear(db, company, { what: 'out', id: out[0]!.id }, now);
    expect((await state(id)).arrived).toBe(true);
    out[0]!.status = 'failed';
    out[0]!.failure_code = 'account_closed';
    for (let i = 0; i < 3; i++) await hear(db, company, { what: 'out', id: out[0]!.id }, now);
    await settleOut(db, now, company);
    wait(130);
    await settleOut(db, now, company);
    expect(await state(id)).toMatchObject({ returned: true, arrived: false, why: 'That bank account has been closed.', undone: expect.stringMatching(/^trr_/) });
    expect([await wallet(who), theirs.all('trr').filter((r) => r.transfer === t!.id).length]).toEqual([20_000, 1]);
  });

  it('sends once when every answer gets lost, even after a day', async () => {
    const { who, to } = await banked(20_000);
    const id = await withdraw(who, 15_000, to);
    wait(130);
    theirs.lose.set('POST /v1/transfers', 2);
    await settleOut(db, now, company);
    expect(await state(id)).toMatchObject({ sending: true, sent: false, trouble: expect.stringMatching('isn’t answering') });
    theirs.lose.set('POST /v1/payouts', 2);
    wait(7200);
    await settleOut(db, now, company);
    theirs.forgetKeys();
    wait(2 * 86_400);
    await settleOut(db, now, company);
    expect(await state(id)).toMatchObject({ sent: true, trouble: null });
    expect([theirs.all('tr').filter((t) => t.transfer_group === id).length, theirs.all('po').filter((p) => (p.metadata as { ref: string }).ref === id).length]).toEqual([1, 1]);
  });

  it('waits when our account there is short, then goes', async () => {
    const { who, to } = await banked(20_000);
    const id = await withdraw(who, 15_000, to);
    const had = theirs.state.balance;
    theirs.state.balance = 100;
    wait(130);
    await settleOut(db, now, company);
    expect(await state(id)).toMatchObject({ sending: false, sent: false, trouble: expect.stringMatching('isn’t enough') });
    expect((await adminRecords(db, now)).payouts.some((p) => p.id === `withdrawal:${id}` && p.stage === 'waiting' && p.note.includes('isn’t enough'))).toBe(true);
    theirs.state.balance = had;
    wait(700);
    await settleOut(db, now, company);
    expect((await state(id)).sent).toBe(true);
  });

  it('gives it all back when Stripe says the bank can’t be used', async () => {
    const { who, to } = await banked(20_000);
    const id = await withdraw(who, 15_000, to);
    wait(130);
    theirs.refuse.set('POST /v1/payouts', { code: 'account_closed', message: 'No.' });
    await settleOut(db, now, company);
    expect([await state(id), await wallet(who)]).toMatchObject([{ returned: true, why: 'That bank account has been closed.', undone: expect.stringMatching(/^trr_/) }, 20_000]);
    expect(theirs.all('tr').find((t) => t.transfer_group === id)!.reversed).toBe(true);
  });

  it('takes away a bank account they removed there', async () => {
    const { who, account } = await banked(20_000);
    Object.assign(account, { external_accounts: { data: [] } });
    await lookAtMyPayee(db, who, now);
    expect((await db.tx((t) => standingOf(t, who, now))).wallet.accounts).toEqual([]);
  });
});

const stripe = new Stripe('sk_test_none');
function signed(type: string, object: unknown, secret = 'whsec_new', part: object = {}): [string, string] {
  const raw = JSON.stringify({ id: 'evt_1', object: 'event', type, livemode: false, data: { object }, ...part });
  return [raw, stripe.webhooks.generateTestHeaderString({ payload: raw, secret })];
}
describe('messages from Stripe', () => {
  const pi = { id: 'pi_x', metadata: { ref: 'abc' } };
  it('are read only when they’re signed, unchanged and recent', () => {
    const [raw, signature] = signed('payment_intent.succeeded', pi);
    expect(company.read(raw, signature)).toEqual([{ what: 'in', id: 'abc', theirs: 'pi_x' }]);
    expect(company.read(...signed('payment_intent.succeeded', pi, 'whsec_old'))).toHaveLength(1);
    expect(() => company.read(raw.replace('abc', 'abd'), signature)).toThrow();
    expect(() => company.read(...signed('payment_intent.succeeded', pi, 'whsec_wrong'))).toThrow();
    expect(() => company.read(raw, '')).toThrow();
    const old = stripe.webhooks.generateTestHeaderString({ payload: raw, secret: 'whsec_new', timestamp: Math.floor(Date.now() / 1000) - 3600 });
    expect(() => company.read(raw, old)).toThrow();
    vi.stubEnv('STRIPE_WEBHOOK_SECRET', '');
    expect(() => payCompany(db, now)!.read(raw, signature)).toThrow();
  });
  it('about real money mean nothing to a test copy', () => {
    expect(company.read(...signed('payment_intent.succeeded', pi, 'whsec_new', { livemode: true }))).toEqual([]);
  });
  it('about things that aren’t ours change nothing', async () => {
    const before = await db.query('select sum(balance)::int as n, count(*)::int as c from money_accounts');
    for (const hint of [...company.read(...signed('payment_intent.succeeded', pi)), { what: 'back', id: 're_none' }, { what: 'out', id: 'po_none' }] as const) await hear(db, company, hint, now);
    expect(await db.query('select sum(balance)::int as n, count(*)::int as c from money_accounts')).toEqual(before);
  });
});

describe('at the end of the day', () => {
  it('matches everything above, both ways round', async () => {
    wait(7200);
    expect(await checkMoney(db, company, now)).toEqual([]);
    expect(await reconcile(db)).toEqual([]);
  });
  it('finds a payment we were never told about', async () => {
    theirs.line('charge', 'ch_stranger', 4200);
    wait(7200);
    expect(await checkMoney(db, company, now)).toEqual([{ what: 'unknown', id: 'ch_stranger', kind: 'in', amount: 4200 }]);
  });
  it('refuses to mix test money with real money', async () => {
    await expect(oneKindOfMoney(db)).resolves.toBeUndefined();
    vi.stubEnv('STRIPE_SECRET_KEY', 'sk_live_x');
    await expect(oneKindOfMoney(db)).rejects.toThrow('test payments');
  });
});
