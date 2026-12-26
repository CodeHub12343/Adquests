import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { inBank, potTotals, spokenFor } from '@/features/admin/books';
import { examplePlan } from '@/features/business/plan';
import { readyToSpend } from '@/features/business/money';
import type { Admin } from '@/features/admin/types';
import { businessView, doBusiness } from './campaigns';
import type { Db } from './db';
import { balanceAt, outside, post, reconcile } from './ledger';
import { rulesToday } from './records';
import { ids, setSample } from './samples';
import { adminRecords, doCommand } from './staff';
import { passIdCheck, standingOf } from './standing';
import { payIn, refusal, testDb } from './testing';
import { addPayee, askToWithdraw, walletAt, walletBalance } from './wallets';

let db: Db;
let now = new Date('2026-12-24T12:00:00Z');
const wait = (seconds: number) => (now = new Date(now.getTime() + seconds * 1000));
beforeAll(async () => {
  db = await testDb();
  await rulesToday(db, now);
}, 60_000);
afterAll(() => db.close());
beforeEach(() => void vi.stubEnv('PAYMENOW_DEMO', 'on'));

const ask = (who: string, name: string, ...args: unknown[]) => doCommand(db, who, name, args, now);
const desk = () => adminRecords(db, now);
const wallet = (who: string) => balanceAt(db, `person:${who}:wallet`);
const matches = (a: Admin) => expect(inBank(a)).toBe(spokenFor(a));

async function rich(name: string, amount: number) {
  const id = crypto.randomUUID();
  await db.query('insert into users (id) values ($1)', [id]);
  await db.query(`insert into contacts (kind, value, user_id, confirmed_at) values ('email', $1, $2, now())`, [`${id}@mail.example`, id]);
  await db.query(`insert into profiles (user_id, name, birthday, country, settings, security, agreed_at, joined_at) values ($1, $2, '1990-01-01', 'United States', '{}', '{}', now(), now())`, [id, name]);
  await db.tx(async (t) => {
    await t.query(`insert into rewards (id, user_id, amount, at, ad, step) values ($1, $2, $3, $4, 'orsa-one', 'watch')`, [`rich:${id}:0`, id, amount, now]);
    await post(t, { key: `rich:${id}`, at: now, name: `${name} got test money`, why: 'Test', moves: [{ place: outside('test', 'Test'), amount: -amount }, { place: await walletAt(t, id), amount }] });
  });
  await db.tx((t) => standingOf(t, id, now));
  await db.tx((t) => passIdCheck(t, id));
  return id;
}
async function withdrawal(who: string, amount: number, last4 = '4821') {
  const [to, id] = [crypto.randomUUID(), crypto.randomUUID()];
  await db.tx((t) => addPayee(t, who, { id: to, last4 }));
  await db.tx((t) => askToWithdraw(t, who, { id, amount, to }, now));
  return `withdrawal:${id}`;
}
const payout = async (id: string) => (await desk()).payouts.find((p) => p.id === id)!;

describe('what staff see', () => {
  it('has real wallets, and scales that balance', async () => {
    const id = await rich('Nadia', 12_345);
    const a = await desk();
    matches(a);
    expect(a.people.find((p) => p.id === `person:${id}`)).toMatchObject({ wallet: 12_345, earned: 12_345, rank: 'Explorer', right: 0 });
    expect(a.entries.find((e) => e.name === 'Nadia got test money')).toMatchObject({ real: true });
    const [all] = await db.query<{ n: number }>(`select sum(balance)::float8 as n from money_accounts where pot = 'wallets'`);
    const sampleOnly = (await db.query<{ data: Admin }>('select data from admin_records'))[0]!.data;
    expect(potTotals(a).wallets - potTotals(sampleOnly).wallets).toBe(all!.n);
  });

  it('never saves real entries into the sample records', async () => {
    await ask('ella', 'holdPayout', 'p-leo', true);
    const text = JSON.stringify((await db.query<{ data: Admin }>('select data from admin_records'))[0]!.data);
    expect(text).not.toMatch(/Nadia|"real":true|M-\d/);
    matches(await desk());
  });
});

describe('payouts', () => {
  it('can be held, let go and sent, and money leaves once', async () => {
    const who = await rich('Omar B', 15_000);
    const id = await withdrawal(who, 12_000);
    expect(await payout(id)).toMatchObject({ stage: 'waiting', state: 'ready', amount: 12_000, to: 'Bank ending 4821' });
    expect((await ask('ella', 'holdPayout', id, true)).result).toBe('done');
    wait(3600);
    expect(await payout(id)).toMatchObject({ stage: 'waiting', state: 'held' });
    expect((await ask('ella', 'sendPayouts', [id])).result).toBe('rule');
    await ask('ella', 'holdPayout', id, false);
    // Nothing's stopping it now, so it goes by itself.
    expect(await payout(id)).toMatchObject({ stage: 'moving' });
    expect(await wallet(who)).toBe(3000);
    matches(await desk());
  });

  it('go once, even when two people press send', async () => {
    const who = await rich('Omar C', 15_000);
    const id = await withdrawal(who, 12_000);
    const [one, two] = await Promise.all([ask('ella', 'sendPayouts', [id]), ask('priya', 'sendPayouts', [id])]);
    expect([one.result, two.result].sort()).toEqual(['done', 'rule']);
    expect(await payout(id)).toMatchObject({ stage: 'moving' });
    expect(await balanceAt(db, `person:${who}:leaving`)).toBe(0);
    expect(await balanceAt(db, `person:${who}:bank`)).toBe(12_000);
    expect([await wallet(who), await walletBalance(db, who)]).toEqual([3000, 3000]);
    matches(await desk());
  });

  it('stay put for someone whose payouts are paused, but not for a sample with the same name', async () => {
    const who = await rich('Rex', 15_000);
    const id = await withdrawal(who, 11_000);
    // The sample Rex is paused. This one isn't.
    expect(await payout(id)).toMatchObject({ state: 'ready' });
    await ask('ella', 'pausePayouts', `person:${who}`, true, 'Checking something');
    expect(await payout(id)).toMatchObject({ state: 'held' });
    expect((await ask('ella', 'holdPayout', id, false)).result).toBe('rule');
    wait(3600);
    expect(await payout(id)).toMatchObject({ stage: 'waiting' });
    await ask('ella', 'pausePayouts', `person:${who}`, false, 'All fine');
    expect(await payout(id)).toMatchObject({ stage: 'moving' });
  });

  it('come back when a bank says no, and we ask once', async () => {
    const who = await rich('Grace', 15_000);
    const id = await withdrawal(who, 10_000, '0000');
    wait(60);
    await desk();
    wait(60);
    expect(await payout(id)).toMatchObject({ stage: 'back', asked: false });
    expect(await wallet(who)).toBe(15_000);
    expect((await ask('ella', 'askForNumber', id)).result).toBe('done');
    expect((await ask('ella', 'askForNumber', id)).result).toBe('rule');
    // The sample Grace has a returned payout too, and it hasn't changed.
    expect((await payout('p-grace')).asked).toBeFalsy();
  });

  it('nobody can send while the switch is off', async () => {
    const id = await withdrawal(await rich('Dora', 11_000), 10_000);
    await ask('helen', 'flipSwitch', 'payouts', false);
    expect((await ask('ella', 'sendPayouts', [id])).result).toBe('rule');
    wait(3600);
    expect(await payout(id)).toMatchObject({ stage: 'waiting' });
    await ask('helen', 'flipSwitch', 'payouts', true);
  });
});

describe('corrections', () => {
  const entryFor = async (name: string) => (await desk()).entries.find((e) => e.name === name)!;
  const waiting = async (entry: string) => (await desk()).proposals.find((p) => p.kind === 'correction' && p.entry === entry && !p.agreed)!;

  it('move real money only when two people agree, and the person can see it', async () => {
    const who = await rich('Ruth', 5000);
    const e = await entryFor('Ruth got test money');
    const ours = await balanceAt(db, 'ours');
    expect((await ask('ella', 'correct', e.id, 1200, 'Ruth’s wallet', 'Us', 'Paid twice by mistake')).result).toBe('done');
    expect(await wallet(who)).toBe(5000);
    const p = await waiting(e.id);
    expect((await ask('ella', 'agree', p.id)).result).toBe('rule');
    const said = await Promise.all([ask('helen', 'agree', p.id), ask('helen', 'agree', p.id)]);
    expect(said.map((x) => x.result).sort()).toEqual(['done', 'rule']);
    expect([await wallet(who), await walletBalance(db, who), await balanceAt(db, 'ours')]).toEqual([3800, 3800, ours + 1200]);
    const { wallet: seen } = await db.tx((t) => standingOf(t, who, now));
    expect(seen.entries.at(-1)).toMatchObject({ amount: -1200, from: { fix: e.id } });
    matches(await desk());
  });

  it('can’t take more than there is, or name an account that isn’t in the entry', async () => {
    const who = await rich('Paula', 11_000);
    const e = await entryFor('Paula got test money');
    expect((await ask('ella', 'correct', e.id, 500, 'Paula’s wallet', 'Ruth’s wallet', 'Trying it on')).result).toBe('rule');
    await ask('ella', 'correct', e.id, 11_000, 'Paula’s wallet', 'Us', 'Paid by mistake');
    await withdrawal(who, 10_000);
    expect(await refusal(ask('helen', 'agree', (await waiting(e.id)).id))).toMatch(/isn’t enough/);
    expect(await wallet(who)).toBe(1000);
  });

  it('keep a business’s wallet page in step', async () => {
    await db.tx((t) => setSample(t, { as: 'strido' }, now));
    await payIn(db, ids.maya, 20_000, 'card', now);
    const before = readyToSpend((await db.tx((t) => businessView(t, ids.maya, now)))!.kept as never);
    const e = await entryFor('Strido added $200.00');
    await ask('ella', 'correct', e.id, 500, 'Us', 'Strido, ready to spend', 'We charged too much');
    await ask('helen', 'agree', (await waiting(e.id)).id);
    const { kept } = (await db.tx((t) => businessView(t, ids.maya, now)))!;
    expect(readyToSpend(kept as never)).toBe(before + 500);
    expect(await refusal(payIn(db, ids.maya, 1000, 'card', now))).toBe('allowed');
  });
});

describe('ads waiting for a check', () => {
  const send = async (user: string) => {
    const id = crypto.randomUUID();
    const plan = examplePlan(now);
    await db.tx((t) => doBusiness(t, user, { name: 'newDraft', args: [id, { ...plan, questions: plan.questions.map((q) => ({ ...q, ok: true })) }] }, now));
    await db.tx((t) => doBusiness(t, user, { name: 'send', args: [id] }, now));
    return id;
  };
  const kept = async () => (await db.tx((t) => businessView(t, ids.maya, now)))!.kept;

  it('reach staff, and the answer and the money go back', async () => {
    await db.tx((t) => setSample(t, { as: 'strido' }, now));
    await payIn(db, ids.maya, 1_000_000, 'card', now);
    const [yes, more, no] = [await send(ids.maya), await send(ids.maya), await send(ids.maya)];
    const a = await desk();
    expect(a.ads.filter((x) => [yes, more, no].includes(x.campaign ?? ''))).toHaveLength(3);
    // The sample ad and the real campaign are the same one, so it's there once.
    expect(a.ads.filter((x) => x.campaign === 'winter-colors')).toHaveLength(1);
    const before = await balanceAt(db, `business:${ids.strido}:ready`);
    expect((await ask('priya', 'judgeAd', `campaign:${yes}`, 'yes', '', 0)).result).toBe('role');
    await ask('ella', 'judgeAd', `campaign:${yes}`, 'yes', '', 0);
    await ask('ella', 'judgeAd', `campaign:${more}`, 'more', 'Show us the proof', 1);
    await ask('ella', 'judgeAd', `campaign:${no}`, 'no', '', 0);
    expect((await ask('ella', 'judgeAd', `campaign:${no}`, 'yes', '', 0)).result).toBe('rule');
    const { campaigns } = await kept();
    const by = (id: string) => campaigns.find((c) => c.id === id)!;
    expect([by(yes).status, by(more).status, by(more).fix, by(no).status]).toEqual([expect.stringMatching(/ready|scheduled/), 'changes', 'Show us the proof', 'cancelled']);
    expect(await balanceAt(db, `business:${ids.strido}:ready`)).toBe(before + by(more).plan.budget + by(no).plan.budget);
    expect((await desk()).ads.some((x) => [yes, more, no].includes(x.campaign ?? ''))).toBe(false);
    matches(await desk());
  });

  it('can’t be approved before the business is', async () => {
    await db.query('update businesses set passed_at = null where id = $1', [ids.strido]);
    const [ad] = (await desk()).ads.filter((x) => x.campaign === 'winter-colors');
    expect(ad).toMatchObject({ blocked: true });
    expect((await ask('ella', 'judgeAd', ad!.id, 'yes', '', 0)).result).toBe('rule');
  });
});

it('ends with every cent accounted for', async () => {
  expect(await reconcile(db)).toEqual([]);
  matches(await desk());
});
