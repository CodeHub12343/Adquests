import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { examplePlan } from '@/features/business/plan';
import { freeIn, leftIn, readyToSpend } from '@/features/business/money';
import type { Plan } from '@/features/business/types';
import { sum } from '@/lib/money';
import { businessOf } from './businesses';
import { businessView, doBusiness } from './campaigns';
import type { Db } from './db';
import { balanceAt, reconcile } from './ledger';
import { rulesToday } from './records';
import { ids, setSample } from './samples';
import { payIn, refusal, testDb } from './testing';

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
async function shop() {
  const user = crypto.randomUUID();
  const email = `owner${made++}@shop.example`;
  await db.query('insert into users (id) values ($1)', [user]);
  await db.query(`insert into contacts (kind, value, user_id, confirmed_at) values ('email', $1, $2, now())`, [email, user]);
  const [b] = await db.query<{ id: string }>(`insert into businesses (name, owner_name, owner_email, joined_at, website_checked, id_checked, passed_at) values ('Kettle', 'Clara', $1, now(), true, true, now()) returning id`, [email]);
  await db.query(`insert into business_members (business_id, user_id, name, email, role, joined_at) values ($1, $2, 'Clara', $3, 'owner', now())`, [b!.id, user, email]);
  return { user, id: b!.id };
}
async function worker(id: string, role: string) {
  const user = crypto.randomUUID();
  await db.query('insert into users (id) values ($1)', [user]);
  await db.query(`insert into business_members (business_id, user_id, name, email, role, joined_at) values ($1, $2, 'Wo', $3, $4, now())`, [id, user, `${user}@shop.example`, role]);
  return user;
}
const does = (user: string, name: string, ...args: unknown[]) => db.tx((t) => doBusiness(t, user, { name, args }, now));
const add = (user: string, amount: number, by: 'card' | 'bank') => payIn(db, user, amount, by, now);
const look = async (user: string) => (await db.tx((t) => businessView(t, user, now)))!.kept;
const ready = (id: string) => balanceAt(db, `business:${id}:ready`);
const free = (c: string) => balanceAt(db, `campaign:${c}:free`);
const plan = (part: Partial<Plan> = {}): Plan => ({ ...examplePlan(now), questions: examplePlan(now).questions.map((q) => ({ ...q, ok: true })), budget: 50_000, daily: 0, ...part });
async function draft(user: string, part: Partial<Plan> = {}) {
  const id = crypto.randomUUID();
  await does(user, 'newDraft', id, plan(part));
  return id;
}

describe('a business’s money', () => {
  it('sets a campaign’s budget aside, and gives it back', async () => {
    const { user, id } = await shop();
    await add(user, 80_000, 'card');
    const c = await draft(user);
    expect([await ready(id), await free(c)]).toEqual([80_000, 0]);
    await does(user, 'send', c);
    expect([await ready(id), await free(c)]).toEqual([30_000, 50_000]);
    await does(user, 'takeBack', c);
    expect([await ready(id), await free(c)]).toEqual([80_000, 0]);
    await does(user, 'takeOut');
    expect([await ready(id), await balanceAt(db, `business:${id}:back`)]).toEqual([0, 80_000]);
    wait(8 * 86_400);
    await look(user);
    expect(await balanceAt(db, `business:${id}:back`)).toBe(0);
  });

  it('counts bank money when it lands, and only then', async () => {
    const { user, id } = await shop();
    await add(user, 60_000, 'bank');
    const c = await draft(user);
    expect(await ready(id)).toBe(0);
    expect(await refusal(does(user, 'send', c))).toMatch('can’t be done now');
    wait(10);
    expect(readyToSpend((await look(user)) as never)).toBe(60_000);
    await look(user);
    expect(await ready(id)).toBe(60_000);
    expect(await refusal(does(user, 'send', c))).toBe('allowed');
  });

  it('never spends the same money twice, even all at once', async () => {
    const { user, id } = await shop();
    await add(user, 50_000, 'card');
    const all = [await draft(user), await draft(user), await draft(user)];
    const said = await Promise.all(all.map((c) => refusal(does(user, 'send', c))));
    expect(said.filter((x) => x === 'allowed')).toHaveLength(1);
    expect(await ready(id)).toBe(0);
    expect(sum(await Promise.all(all.map(free)))).toBe(50_000);
  });

  it('fixes the fee when a campaign is sent, and follows today’s price until then', async () => {
    const { user } = await shop();
    await add(user, 200_000, 'card');
    const [sent, later] = [await draft(user), await draft(user)];
    await does(user, 'send', sent);
    await db.query(`update admin_records set data = jsonb_set(data, '{rules,fee}', '20')`);
    const { campaigns } = await look(user);
    expect(campaigns.find((c) => c.id === sent)!.fee).toBe(25);
    expect(campaigns.find((c) => c.id === later)!.fee).toBe(20);
    await db.query(`update admin_records set data = jsonb_set(data, '{rules,fee}', '25')`);
  });

  it('only lets people do their own job', async () => {
    const { user, id } = await shop();
    const [campaigns, money, reports] = [await worker(id, 'campaigns'), await worker(id, 'money'), await worker(id, 'reports')];
    expect(await refusal(add(campaigns, 5000, 'card'))).toMatch('doesn’t include');
    expect(await refusal(add(money, 5000, 'card'))).toBe('allowed');
    const c = await draft(user);
    expect(await refusal(does(campaigns, 'edit', c, { name: 'New name' }))).toBe('allowed');
    expect(await refusal(does(campaigns, 'edit', c, { budget: 1_000_000 }))).toMatch('doesn’t include');
    expect(await refusal(does(campaigns, 'send', c))).toMatch('doesn’t include');
    for (const [name, ...args] of [['edit', c, { name: 'x' }], ['removeDraft', c], ['takeOut'], ['newDraft', crypto.randomUUID(), null]] as [string, ...unknown[]][]) expect(await refusal(does(reports, name, ...args))).toMatch('doesn’t include');
  });

  it('shows card, bank and tax details only to people who look after the money', async () => {
    const { user, id } = await shop();
    await add(user, 5000, 'card');
    await does(user, 'setBillTo', { name: 'Shop Ltd', tax: '12-345', email: 'bills@shop.example' });
    for (const [role, sees] of [['money', true], ['marketing', false], ['campaigns', false], ['reports', false]] as const) {
      const { kept } = (await businessView(db, await worker(id, role), new Date()))!;
      expect([role, !!kept.card, kept.billTo.tax]).toEqual([role, sees, sees ? '12-345' : '']);
    }
    expect((await businessView(db, user, new Date()))!.kept.card).toBeTruthy();
  });

  it('refuses anything it doesn’t recognise', async () => {
    const { user } = await shop();
    const c = await draft(user);
    const bad: [string, ...unknown[]][] = [
      ['addMoney', 5000, 'card'], ['approve', c], ['constructor'],
      ['edit', c, { status: 'running' }], ['edit', c, { fee: 0 }], ['edit', c, { pay: [-100, 200, 0, 0] }], ['edit', c, { pay: [10_000, 10_000, 0, 0] }], ['edit', c, { pay: [1, 2, 3] }],
      ['edit', c, { seconds: 90 }], ['edit', c, { starts: '2026-02-31' }], ['edit', c, { audience: { from: 12, to: 40, places: [], likes: [], languages: [] } }],
      ['edit', c, { name: 'x'.repeat(35) }], ['edit', c, { __proto__x: 1 }], ['newDraft', 'light-as-air', null], ['setAuto', { on: 'yes', below: 5000 }],
    ];
    for (const [name, ...args] of bad) expect([name, args, await refusal(does(user, name, ...args))]).not.toContain('allowed');
    expect((await look(user)).campaigns[0]!.plan.name).toBe('Strido Trail 2');
  });

  it('can’t touch another business’s campaign', async () => {
    const [one, two] = [await shop(), await shop()];
    const c = await draft(one.user);
    expect(await refusal(does(two.user, 'edit', c, { name: 'Mine now' }))).not.toBe('allowed');
    expect(await refusal(does(two.user, 'newDraft', c, plan()))).not.toBe('allowed');
    expect((await look(two.user)).campaigns).toEqual([]);
  });

  it('stops a business we’ve said no to, but its money can still leave', async () => {
    const { user, id } = await shop();
    await add(user, 50_000, 'card');
    await db.query('update businesses set refused_at = now(), passed_at = null where id = $1', [id]);
    expect(await refusal(add(user, 5000, 'card'))).toMatch('stopped this business');
    expect(await refusal(does(user, 'takeOut'))).toBe('allowed');
  });

  it('takes no real money on a hosted copy yet', async () => {
    const { user } = await shop();
    vi.stubEnv('PAYMENOW_DEMO', 'off');
    vi.stubEnv('DATABASE_URL', 'postgres://example');
    expect(await refusal(add(user, 5000, 'card'))).toMatch('setting up payments');
    vi.unstubAllEnvs();
  });
});

describe('the sample business', () => {
  it('starts with books that match its pages, however often it’s started again', async () => {
    for (const draftToo of [false, true]) {
      await db.tx((t) => setSample(t, { as: 'strido', draft: draftToo }, now));
      const b = await look(ids.maya);
      expect(b.campaigns).toHaveLength(draftToo ? 12 : 11);
      expect(await ready(ids.strido)).toBe(readyToSpend(b as never));
      for (const c of b.campaigns.filter((x) => x.budget)) expect([c.id, await free(c.id), await balanceAt(db, `campaign:${c.id}:held`)]).toEqual([c.id, freeIn(c), leftIn(c) - freeIn(c)]);
      await does(ids.maya, 'pause', 'light-as-air');
      await does(ids.maya, 'stop', 'light-as-air');
    }
    expect((await businessOf(db, ids.maya))!.company.name).toBe('Strido');
  });

  it('puts the sample person back too', async () => {
    for (const [wallet, balance] of [['almost', 6450], ['ready', 11_250], ['gold', 6450]] as const) {
      await db.tx((t) => setSample(t, { as: 'person', wallet }, now));
      expect(await balanceAt(db, `person:${ids.person}:wallet`)).toBe(balance);
    }
  });

  it('leaves every cent accounted for', async () => expect(await reconcile(db)).toEqual([]));
});
