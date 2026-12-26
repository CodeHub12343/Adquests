import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { readyToSpend, whereMoneyIs } from '@/features/business/money';
import { examplePlan } from '@/features/business/plan';
import type { Business } from '@/features/business/types';
import { businessView, doBusiness } from '../campaigns';
import type { Db } from '../db';
import { balanceAt, outside, post, reconcile } from '../ledger';
import { rulesToday } from '../records';
import { ids, setSample } from '../samples';
import { adminRecords, doCommand } from '../staff';
import { passIdCheck, standingOf } from '../standing';
import { payIn, refusal, testDb } from '../testing';
import { addPayee, askToWithdraw, walletAt } from '../wallets';
import { checkMoney } from './check';
import { payCompany } from './company';
import { lookAtPayment, lookAtQuestion, owedBy, startPayment } from './incoming';
import { playPractice, type PracticeMove } from './practice';
import { settleActedAll } from './rounds';

let db: Db;
let now = new Date('2026-12-24T12:00:00Z');
const wait = (seconds: number) => (now = new Date(now.getTime() + seconds * 1000));
beforeAll(async () => {
  db = await testDb();
  await rulesToday(db, now);
}, 60_000);
afterAll(() => db.close());
beforeEach(() => void vi.stubEnv('PAYMENOW_DEMO', 'on'));

let made = 0;
async function shop(role = 'owner') {
  const user = crypto.randomUUID();
  const email = `pay${made++}@shop.example`;
  await db.query('insert into users (id) values ($1)', [user]);
  await db.query(`insert into contacts (kind, value, user_id, confirmed_at) values ('email', $1, $2, now())`, [email, user]);
  const [b] = await db.query<{ id: string }>(`insert into businesses (name, owner_name, owner_email, joined_at, website_checked, id_checked, passed_at) values ('Kettle', 'Clara', $1, now(), true, true, now()) returning id`, [email]);
  await db.query(`insert into business_members (business_id, user_id, name, email, role, joined_at) values ($1, $2, 'Clara', $3, $4, now())`, [b!.id, user, email, role]);
  return { user, id: b!.id };
}
const look = async (user: string) => (await db.tx((t) => businessView(t, user, now)))!.kept as unknown as Business;
const does = (user: string, name: string, ...args: unknown[]) => db.tx((t) => doBusiness(t, user, { name, args }, now));
const ready = (id: string) => balanceAt(db, `business:${id}:ready`);
const play = (id: string, move: PracticeMove) => db.tx(async (t) => { await playPractice(t, id, move, now); await settleActedAll(t, now); });
const question = async (id: string, move: 'question' | 'win' | 'lose') => {
  await play(move === 'question' ? `in:${id}` : `question:${id}`, move);
  await db.tx((t) => lookAtQuestion(t, payCompany(t, now)!, `question:${id}`, now));
};
async function sendAd(user: string, budget: number) {
  const id = crypto.randomUUID();
  const plan = examplePlan(now);
  await does(user, 'newDraft', id, { ...plan, budget, daily: 0, questions: plan.questions.map((q) => ({ ...q, ok: true })) });
  await does(user, 'send', id);
  return id;
}
async function person(amount: number) {
  const id = crypto.randomUUID();
  await db.query('insert into users (id) values ($1)', [id]);
  await db.query(`insert into profiles (user_id, name, birthday, country, settings, security, agreed_at, joined_at) values ($1, 'Remi', '1990-01-01', 'United States', '{}', '{}', now(), now())`, [id]);
  await db.tx(async (t) => {
    await t.query(`insert into rewards (id, user_id, amount, at, ad, step) values ($1, $2, $3, $4, 'orsa-one', 'watch')`, [`rich:${id}:0`, id, amount, now]);
    await post(t, { key: `rich:${id}`, at: now, name: 'Test money', why: 'Test', moves: [{ place: outside('test', 'Test'), amount: -amount }, { place: await walletAt(t, id), amount }] });
    await passIdCheck(t, id);
  });
  return id;
}
const bank = async (who: string, last4 = '4821') => (await db.tx((t) => addPayee(t, who, { id: crypto.randomUUID(), last4 }))).id;
async function withdraw(who: string, amount: number, to?: string) {
  const id = crypto.randomUUID();
  const place = to ?? (await bank(who));
  await db.tx((t) => askToWithdraw(t, who, { id, amount, to: place }, now));
  return id;
}
const mine = async (who: string) => (await db.tx((t) => standingOf(t, who, now))).wallet.withdrawals.at(-1)!;
const wallet = (who: string) => balanceAt(db, `person:${who}:wallet`);

describe('a business paying in', () => {
  it('adds nothing until the company has the money', async () => {
    const { user, id } = await shop();
    const p = crypto.randomUUID();
    const { url } = await startPayment(db, user, { id: p, amount: 5000, by: 'card' }, now, 'https://app.example');
    expect(url).toBe(`/practice/pay/${p}`);
    expect((await lookAtPayment(db, user, p, now)).state).toBe('open');
    expect([await ready(id), (await look(user)).entries]).toEqual([0, []]);
    await play(`in:${p}`, 'pay');
    for (let i = 0; i < 3; i++) await lookAtPayment(db, user, p, now);
    expect([await ready(id), (await look(user)).card]).toEqual([5000, '4242']);
    expect((await look(user)).entries).toHaveLength(1);
  });

  it('gives the same page for the same request, and refuses it changed or from someone else', async () => {
    const [one, two] = [await shop(), await shop()];
    const p = crypto.randomUUID();
    const start = (user: string, amount: number, by = 'card') => startPayment(db, user, { id: p, amount, by }, now, 'https://app.example');
    const urls = await Promise.all([start(one.user, 5000), start(one.user, 5000)]);
    expect(urls[0]).toEqual(urls[1]);
    expect(await refusal(start(one.user, 9000))).toMatch('already been dealt with');
    expect(await refusal(start(one.user, 5000, 'bank'))).toMatch('already been dealt with');
    expect(await refusal(start(two.user, 5000))).toMatch('already been dealt with');
    expect(await refusal(lookAtPayment(db, two.user, p, now))).toMatch('can’t find');
    await play(`in:${p}`, 'pay');
    expect(await refusal(start(one.user, 5000))).toMatch('already been dealt with');
  });

  it('refuses odd amounts, the wrong job, and everything while it’s switched off', async () => {
    const { user } = await shop();
    const start = (who: string, amount: unknown, by: unknown = 'card') => refusal(startPayment(db, who, { id: crypto.randomUUID(), amount, by }, now, 'https://app.example'));
    for (const amount of [999, 10_000_001, 5000.5, '5000', -5000, null, NaN]) expect([amount, await start(user, amount)]).not.toContain('allowed');
    expect(await start(user, 5000, 'gold')).not.toBe('allowed');
    expect(await start((await shop('campaigns')).user, 5000)).toMatch('doesn’t include');
    await doCommand(db, 'helen', 'flipSwitch', ['deposits', false], now);
    expect(await start(user, 5000)).toMatch('switched off');
    await doCommand(db, 'helen', 'flipSwitch', ['deposits', true], now);
    expect(await start(user, 5000)).toBe('allowed');
  });

  it('counts bank money only once it lands, and never when it fails', async () => {
    const { user, id } = await shop();
    const good = await payIn(db, user, 6000, 'bank', now);
    const badOne = await payIn(db, user, 7000, 'bank', now);
    expect(await ready(id)).toBe(0);
    await play(`in:${badOne}`, 'fail');
    wait(10);
    const b = await look(user);
    expect([await ready(id), readyToSpend(b), b.bank]).toEqual([6000, 6000, '6789']);
    expect(b.entries.find((e) => e.id === badOne)).toMatchObject({ failed: true });
    expect(b.entries.find((e) => e.id === good)!.coming).toBeUndefined();
    expect(await refusal(play(`in:${badOne}`, 'finish'))).toMatch('can’t happen');
  });

  it('leaves a turned-down card with nothing charged and nothing listed', async () => {
    const { user, id } = await shop();
    const p = await payIn(db, user, 6000, 'card', now, 'refuse');
    expect(await lookAtPayment(db, user, p, now)).toMatchObject({ state: 'failed', why: 'The card was turned down.' });
    expect([await ready(id), (await look(user)).entries]).toEqual([0, []]);
  });

  it('tops up once when it runs low', async () => {
    const { user, id } = await shop();
    await payIn(db, user, 100_000, 'card', now);
    await does(user, 'setAuto', { on: true, below: 60_000 });
    expect(await ready(id)).toBe(100_000);
    await sendAd(user, 50_000);
    const b = await look(user);
    expect([await ready(id), readyToSpend(b)]).toEqual([100_000, 100_000]);
    expect(b.entries.filter((e) => e.kind === 'topped-up')).toHaveLength(1);
  });
});

describe('sending money back', () => {
  it('splits it over the payments it came from, newest first', async () => {
    const { user, id } = await shop();
    const first = await payIn(db, user, 6000, 'card', now);
    const second = await payIn(db, user, 5000, 'bank', now);
    wait(10);
    await look(user);
    await does(user, 'takeOut');
    const b = await look(user);
    expect(b.entries.filter((e) => e.kind === 'refund').map((e) => [e.amount, e.by])).toEqual([[-5000, 'bank'], [-6000, 'card']]);
    expect(await db.query('select id, sent_back::int as back from payments where business_id = $1 order by line', [id])).toEqual([{ id: first, back: 6000 }, { id: second, back: 5000 }]);
    expect([await ready(id), await balanceAt(db, `business:${id}:back`)]).toEqual([0, 11_000]);
    expect(await refusal(does(user, 'takeOut'))).toMatch('nothing to send back');
    wait(8 * 86_400);
    await look(user);
    expect(await balanceAt(db, `business:${id}:back`)).toBe(0);
  });

  it('puts it back when the card can’t take it', async () => {
    const { user, id } = await shop();
    await payIn(db, user, 6000, 'card', now);
    await does(user, 'takeOut');
    const [r] = await db.query<{ id: string }>('select r.id from refunds r join payments p on p.id = r.payment where p.business_id = $1', [id]);
    await play(`back:${r!.id}`, 'fail');
    expect([await ready(id), readyToSpend(await look(user)), whereMoneyIs(await look(user)).back]).toEqual([6000, 6000, 0]);
    expect(await refusal(does(user, 'takeOut'))).toBe('allowed');
  });

  it('goes out once when two people press it together', async () => {
    const { user, id } = await shop();
    await payIn(db, user, 6000, 'card', now);
    const said = await Promise.all([refusal(does(user, 'takeOut')), refusal(does(user, 'takeOut'))]);
    expect(said.filter((x) => x === 'allowed')).toHaveLength(1);
    expect(await balanceAt(db, `business:${id}:back`)).toBe(6000);
  });
});

describe('a bank questioning a payment', () => {
  it('holds what’s left, writes down the rest, and undoes it all when they win', async () => {
    const { user, id } = await shop();
    const p = await payIn(db, user, 60_000, 'card', now);
    await sendAd(user, 50_000);
    await question(p, 'question');
    expect([await ready(id), await owedBy(db, id), readyToSpend(await look(user))]).toEqual([0, 50_000, 0]);
    expect(await db.query('select stopped from businesses where id = $1', [id])).toEqual([{ stopped: true }]);
    expect(await refusal(does(user, 'takeOut'))).toMatch('A bank is asking');
    expect((await adminRecords(db, now)).money).toMatchObject({ owed: 50_000, asked: [{ business: 'Kettle', amount: 60_000, taken: 10_000 }] });
    // Money that comes in later pays what's owed before it can be spent.
    await payIn(db, user, 20_000, 'card', now);
    expect([await ready(id), await owedBy(db, id)]).toEqual([0, 30_000]);
    await question(p, 'win');
    await question(p, 'win').catch(() => {});
    expect([await ready(id), await owedBy(db, id), readyToSpend(await look(user))]).toEqual([30_000, 0, 30_000]);
  });

  it('keeps the money gone when they lose', async () => {
    const { user, id } = await shop();
    const p = await payIn(db, user, 60_000, 'card', now);
    await question(p, 'question');
    await question(p, 'lose');
    expect([await ready(id), await owedBy(db, id)]).toEqual([0, 0]);
    expect((await adminRecords(db, now)).money!.asked).toEqual([]);
    // The lost payment can't be sent back as well.
    await payIn(db, user, 5000, 'card', now);
    await does(user, 'takeOut');
    expect((await look(user)).entries.at(-1)).toMatchObject({ kind: 'refund', amount: -5000 });
  });
});

describe('money going out', () => {
  it('holds more than $500 in a day for a person, and goes when they say so', async () => {
    const who = await person(80_000);
    const to = await bank(who);
    await withdraw(who, 40_000, to);
    wait(20);
    expect((await mine(who)).sentAt).toBeDefined();
    const big = await withdraw(who, 20_000, to);
    wait(20);
    expect((await mine(who)).sentAt).toBeUndefined();
    expect((await mine(who)).held).toBe(true);
    const seen = async () => (await adminRecords(db, now)).payouts.find((p) => p.id === `withdrawal:${big}`)!;
    expect(await seen()).toMatchObject({ stage: 'waiting', state: 'held', note: 'On hold. More than $500.00 in a day.' });
    await doCommand(db, 'ella', 'holdPayout', [`withdrawal:${big}`, false], now);
    expect((await mine(who)).sentAt).toBeDefined();
    expect(await seen()).toMatchObject({ stage: 'moving' });
  });

  it('holds a bank account that somebody else uses', async () => {
    const [one, two] = [await person(20_000), await person(20_000)];
    const [a, b] = [await bank(one), await bank(two)];
    await db.query(`update payees set print = 'same' where id = any($1::uuid[])`, [[a, b]]);
    const id = await withdraw(two, 10_000, b);
    wait(20);
    expect((await mine(two)).sentAt).toBeUndefined();
    expect((await adminRecords(db, now)).payouts.find((p) => p.id === `withdrawal:${id}`)!.note).toMatch('same bank account');
  });

  it('comes back once, even after it had arrived', async () => {
    const who = await person(20_000);
    const id = await withdraw(who, 15_000);
    wait(20);
    await mine(who);
    await play(`out:${id}`, 'finish');
    expect((await mine(who)).arrivedAt).toBeDefined();
    await db.query(`update practice_pay set state = 'failed', why = 'That bank account has been closed.' where id = $1`, [`out:${id}`]);
    const { hearAboutOut } = await import('./outgoing');
    for (let i = 0; i < 3; i++) await hearAboutOut(db, payCompany(db, now)!, `out:${id}`, now);
    await mine(who);
    expect(await mine(who)).toMatchObject({ why: 'That bank account has been closed.', returnedAt: expect.any(String) });
    expect((await mine(who)).arrivedAt).toBeUndefined();
    expect(await wallet(who)).toBe(20_000);
    expect(await db.query(`select count(*)::int as n from practice_pay where kind = 'undo' and ref = $1`, [id])).toEqual([{ n: 1 }]);
  });
});

describe('the daily check', () => {
  const check = () => checkMoney(db, payCompany(db, now)!, now);
  it('finds nothing wrong, with samples and all of the above in the books', async () => {
    await db.tx((t) => setSample(t, { as: 'strido' }, now));
    await db.tx((t) => setSample(t, { as: 'person', wallet: 'ready' }, now));
    await adminRecords(db, now);
    wait(7200);
    expect(await check()).toEqual([]);
    expect(await reconcile(db)).toEqual([]);
  });

  it('finds money we don’t know about, the wrong amount, and money that isn’t there', async () => {
    const { user } = await shop();
    const [wrong, gone] = [await payIn(db, user, 6000, 'card', now), await payIn(db, user, 7000, 'card', now)];
    await db.query(`insert into practice_pay (id, kind, ref, amount, paid_by, state, at) values ('in:stranger', 'in', 'x', 4200, 'card', 'paid', $1)`, [now]);
    await db.query('update practice_pay set amount = 5900 where id = $1', [`in:${wrong}`]);
    await db.query('delete from practice_pay where id = $1', [`in:${gone}`]);
    wait(7200);
    expect(await check()).toEqual([
      { what: 'unknown', id: 'in:stranger', kind: 'in', amount: 4200 },
      { what: 'amount', id: `in:${wrong}`, kind: 'in', amount: 5900, ours: 6000 },
      { what: 'missing', id: `in:${gone}`, kind: 'in', amount: 7000 },
    ]);
    expect((await adminRecords(db, now)).money!.checked!.faults).toHaveLength(3);
  });

  it('is never saved into the sample records', async () => {
    await doCommand(db, 'ella', 'holdPayout', ['p-leo', true], now);
    expect((await db.query<{ has: boolean }>(`select data ? 'money' as has from admin_records`))[0]!.has).toBe(false);
  });

  it('starts sample people again without leaving anything behind', async () => {
    const before = (await db.query<{ n: number }>('select count(*)::int as n from practice_pay'))[0]!.n;
    await payIn(db, ids.maya, 6000, 'card', now);
    await db.tx((t) => setSample(t, { as: 'strido' }, now));
    expect((await db.query<{ n: number }>('select count(*)::int as n from practice_pay'))[0]!.n).toBe(before);
    expect(await reconcile(db)).toEqual([]);
  });
});

describe('who moves the money', () => {
  const who = (env: Record<string, string>) => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    for (const [k, v] of Object.entries(env)) vi.stubEnv(k, v);
    const name = payCompany(db, now)?.name ?? null;
    vi.unstubAllEnvs();
    return name;
  };
  const hosted = { PAYMENOW_DEMO: 'off', DATABASE_URL: 'postgres://example' };
  it('is the practice company here, and nobody on a hosted copy until it’s set up', () => {
    expect(who({ PAYMENOW_DEMO: 'on' })).toBe('practice');
    expect(who(hosted)).toBeNull();
    expect(who({ ...hosted, PAYMENOW_PAY: 'stripe' })).toBeNull();
    expect(who({ ...hosted, PAYMENOW_PAY: 'paypal', STRIPE_SECRET_KEY: 'sk_test_x' })).toBeNull();
    expect(who({ ...hosted, PAYMENOW_PAY: 'stripe', STRIPE_SECRET_KEY: 'pk_test_x' })).toBeNull();
    expect(who({ ...hosted, PAYMENOW_PAY: 'stripe', STRIPE_SECRET_KEY: 'sk_test_x' })).toBe('stripe-test');
  });
  it('never touches real money by accident', () => {
    const live = { PAYMENOW_PAY: 'stripe', STRIPE_SECRET_KEY: 'sk_live_x' };
    expect(who({ ...hosted, ...live })).toBeNull();
    expect(who({ PAYMENOW_DEMO: 'on', ...live, PAYMENOW_PAY_LIVE: 'on' })).toBeNull();
    expect(who({ ...hosted, ...live, PAYMENOW_PAY_LIVE: 'on' })).toBe('stripe-live');
  });
});
