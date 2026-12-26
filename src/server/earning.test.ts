import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { findAd } from '@/data/ads';
import { costEach } from '@/features/pricing/bill';
import { sum } from '@/lib/money';
import { rightAnswers } from './answers';
import { markAnswer } from './ai/marking';
import type { Db } from './db';
import { finishStep, quietAfter, startAd, stopAd } from './earning';
import { balanceAt, reconcile } from './ledger';
import { rulesToday } from './records';
import { addSkills, passIdCheck, reachRank, standingOf } from './standing';
import { refusal, testDb } from './testing';
import { addPayee, askToWithdraw, payOutOnClosing, walletBalance } from './wallets';

let db: Db;
let now = new Date('2026-12-24T12:00:00Z');
const wait = (seconds: number) => (now = new Date(now.getTime() + seconds * 1000));

beforeAll(async () => {
  db = await testDb();
  await rulesToday(db, now);
}, 60_000);
afterAll(() => db.close());

async function someone(name = 'Ann'): Promise<string> {
  const id = crypto.randomUUID();
  await db.query('insert into users (id) values ($1)', [id]);
  await db.query(`insert into profiles (user_id, name, birthday, country, settings, security, agreed_at, joined_at) values ($1, $2, '1990-01-01', 'United States', '{}', '{}', now(), now())`, [id, name]);
  return id;
}
const wallet = (who: string) => balanceAt(db, `person:${who}:wallet`);
const start = (who: string, ad = 'orsa-one') => db.tx((t) => startAd(t, who, { ad }, now));
/** The same two halves as the real request: anything they wrote is read first, then the money moves. */
const step = async (who: string, id: string, name: string, value?: unknown) => {
  const body = { id, step: name, value };
  const mark = await markAnswer(db, who, body, now);
  return db.tx((t) => finishStep(t, who, body, now, mark));
};
const look = (who: string) => db.tx((t) => standingOf(t, who, now));
const adMoney = async (ad = 'orsa-one') => [await balanceAt(db, `ad:${ad}:free`), await balanceAt(db, `ad:${ad}:held`)];

async function wholeAd(who: string, ad = 'orsa-one') {
  const s = await start(who, ad);
  wait(15);
  for (const x of s.steps) await step(who, s.id, x.id, { watch: undefined, question: rightAnswers[ad], rate: 1, more: 'A cheaper price' }[x.kind]);
  return s;
}
/** Puts money in a wallet through the same door as everyone else's. */
async function rich(who: string, amount: number) {
  const { post, outside } = await import('./ledger');
  const { walletAt } = await import('./wallets');
  await db.tx(async (t) => {
    await t.query(`insert into rewards (id, user_id, amount, at, ad, step) values ($1, $2, $3, $4, 'orsa-one', 'watch')`, [`rich:${crypto.randomUUID()}`, who, amount, now]);
    await post(t, { key: `rich:${crypto.randomUUID()}`, at: now, name: 'Test money', why: 'Test', moves: [{ place: outside('test', 'Test'), amount: -amount }, { place: await walletAt(t, who), amount }] });
  });
}

describe('earning', () => {
  it('sets the whole reward aside first, then pays each step with our fee on top', async () => {
    const ann = await someone();
    const oursBefore = await balanceAt(db, 'ours');
    const s = await start(ann);
    const each = s.steps.map((x) => x.reward);
    expect(each).toEqual([10, 20, 30, 40]);
    const [free, held] = await adMoney();
    expect(held).toBe(costEach(100, 25));
    wait(15);
    expect(await step(ann, s.id, 'watch')).toEqual({ landed: true, done: 1 });
    expect(await wallet(ann)).toBe(10);
    await step(ann, s.id, 'question', '300');
    await step(ann, s.id, 'rate', 1);
    expect(await step(ann, s.id, 'more', 'A cheaper price')).toEqual({ landed: true, done: 4 });
    expect(await wallet(ann)).toBe(100);
    expect(await balanceAt(db, 'ours')).toBe(oursBefore + 25);
    expect(await adMoney()).toEqual([free, 0]);
    expect((await look(ann)).today).toEqual(['orsa-one']);
  });

  it('keeps what was earned when someone stops, and gives the ad the rest back', async () => {
    const bo = await someone();
    const [free] = await adMoney();
    const s = await start(bo);
    wait(15);
    await step(bo, s.id, 'watch');
    await step(bo, s.id, 'question', '300');
    await step(bo, s.id, 'rate', 5);
    await db.tx((t) => stopAd(t, bo, { id: s.id }, now));
    expect(await wallet(bo)).toBe(60);
    expect(await adMoney()).toEqual([free! - 75, 0]);
    expect(await refusal(step(bo, s.id, 'more', 'Too late to add'))).toMatch('has ended');
    expect(await refusal(start(bo))).toMatch('back tomorrow');
    wait(21 * 3600);
    expect(await refusal(start(bo))).toBe('allowed');
  });

  it('never pays the same step twice, even all at once', async () => {
    const cy = await someone();
    const s = await start(cy);
    wait(15);
    await Promise.all(Array.from({ length: 6 }, () => step(cy, s.id, 'watch')));
    expect(await wallet(cy)).toBe(10);
    await Promise.all(Array.from({ length: 6 }, () => step(cy, s.id, 'question', '300')));
    expect(await wallet(cy)).toBe(30);
    expect((await look(cy)).wallet.entries).toHaveLength(2);
  });

  it('starts one session however many times it’s asked', async () => {
    const di = await someone();
    const all = await Promise.all(Array.from({ length: 5 }, () => start(di)));
    expect(new Set(all.map((s) => s.id)).size).toBe(1);
  });

  it('checks everything itself instead of believing the browser', async () => {
    const ed = await someone();
    const s = await start(ed);
    expect(await refusal(step(ed, s.id, 'watch'))).toMatch('hasn’t finished');
    wait(15);
    expect(await refusal(step(ed, s.id, 'more', 'Skip to the end'))).toMatch('isn’t open yet');
    await step(ed, s.id, 'watch');
    expect(await step(ed, s.id, 'question', '200')).toEqual({ landed: false });
    expect(await step(ed, s.id, 'question', { id: '300' })).toEqual({ landed: false });
    expect(await step(ed, s.id, 'question', '300')).toEqual({ landed: true, done: 2 });
    for (const stars of [0, 6, 2.5, '5', null]) expect(await refusal(step(ed, s.id, 'rate', stars))).not.toBe('allowed');
    await step(ed, s.id, 'rate', 2);
    expect(await refusal(step(ed, s.id, 'more', '   short '))).toMatch('few more words');
    expect(await refusal(step(ed, s.id, 'nonsense'))).not.toBe('allowed');
    expect(await wallet(ed)).toBe(60);
    const [row] = await db.query('select first_try, stars from ad_sessions where id = $1', [s.id]);
    expect(row).toEqual({ first_try: false, stars: 2 });
  });

  it('won’t let one person use another’s session', async () => {
    const [fay, gus] = [await someone(), await someone()];
    const s = await start(fay);
    wait(15);
    expect(await refusal(step(gus, s.id, 'watch'))).toMatch('has ended');
    expect(await wallet(gus)).toBe(0);
  });

  it('lets go of money after an hour of quiet, and only keeps three ads open', async () => {
    const hal = await someone();
    await start(hal);
    expect((await adMoney())[1]).toBeGreaterThan(0);
    wait(quietAfter / 1000 + 1);
    await look(hal);
    expect((await adMoney())[1]).toBe(0);
    for (const ad of ['orsa-one', 'nubo', 'hushtone', 'fizzle']) {
      wait(1);
      await start(hal, ad);
    }
    expect(await db.query('select ad from ad_sessions where user_id = $1 and ended_at is null order by ad', [hal])).toEqual([{ ad: 'fizzle' }, { ad: 'hushtone' }, { ad: 'nubo' }]);
  });

  it('keeps the promised pay when someone’s rank changes halfway', async () => {
    const ivy = await someone();
    const s = await start(ivy);
    await db.query(`update standings set rank = 'Silver' where user_id = $1`, [ivy]);
    wait(15);
    await step(ivy, s.id, 'watch');
    expect(await wallet(ivy)).toBe(10);
  });

  it('charges a fee for the parts that adds up to the fee for the whole', async () => {
    const jo = await someone();
    const before = await balanceAt(db, 'ours');
    const s = await wholeAd(jo, 'nubo');
    const total = sum(s.steps.map((x) => x.reward));
    expect((await balanceAt(db, 'ours')) - before).toBe(costEach(total, 25) - total);
    expect(total).toBe(sum(findAd('nubo')!.lowerRewards!.Explorer));
  });
});

describe('ranks', () => {
  it('only opens a rank the score has reached', async () => {
    const kim = await someone();
    expect(await refusal(db.tx((t) => reachRank(t, kim, { rank: 'Diamond' }, now)))).toMatch('isn’t open yet');
    await db.tx((t) => addSkills(t, kim, { skills: [] }));
    await db.query(`update standings set points = '{"finishing":28,"facts":17,"thought":14,"real":14,"skills":6}', rank = 'Silver' where user_id = $1`, [kim]);
    expect(await refusal(db.tx((t) => reachRank(t, kim, { rank: 'Gold' }, now)))).toMatch('isn’t open yet');
    await db.tx((t) => addSkills(t, kim, { skills: ['Cooking'] }));
    expect(await refusal(db.tx((t) => reachRank(t, kim, { rank: 'Gold' }, now)))).toMatch('isn’t open yet');
    // Checking an ID is the last point they need.
    await db.tx((t) => passIdCheck(t, kim));
    expect(await refusal(db.tx((t) => addSkills(t, kim, { skills: ['Hacking'] })))).not.toBe('allowed');
    await db.tx((t) => reachRank(t, kim, { rank: 'Gold' }, now));
    await db.tx((t) => reachRank(t, kim, { rank: 'Gold' }, now));
    const { progress } = await look(kim);
    expect(progress).toMatchObject({ rank: 'Gold', skills: ['Cooking'], reached: { Gold: now.toISOString() } });
  });
});

describe('taking money out', () => {
  const bank = async (who: string, last4 = '4821') => (await db.tx((t) => addPayee(t, who, { id: crypto.randomUUID(), last4 }))).id;
  const ask = (who: string, amount: unknown, to: string, id = crypto.randomUUID()) => db.tx((t) => askToWithdraw(t, who, { id, amount, to }, now));

  it('needs $100 and an ID the first time, then smaller amounts are fine', async () => {
    const lee = await someone();
    const to = await bank(lee);
    await rich(lee, 9999);
    expect(await refusal(ask(lee, 9999, to))).toMatch('least you can take out is $100.00');
    await rich(lee, 5001);
    expect(await refusal(ask(lee, 10_000, to))).toMatch('check your ID');
    await db.tx((t) => passIdCheck(t, lee));
    for (const odd of [10_000.5, '10000', -1, null, 15_001]) expect(await refusal(ask(lee, odd, to))).not.toBe('allowed');
    expect(await refusal(ask(lee, 10_000, to))).toBe('allowed');
    expect(await wallet(lee)).toBe(5000);
    expect(await refusal(ask(lee, 499, to))).toMatch('$5.00');
    expect(await refusal(ask(lee, 500, to))).toBe('allowed');
  });

  it('sends once, however many times it’s asked, and never more than there is', async () => {
    const mo = await someone();
    const to = await bank(mo);
    await rich(mo, 15_000);
    await db.tx((t) => passIdCheck(t, mo));
    const id = crypto.randomUUID();
    await Promise.all(Array.from({ length: 5 }, () => ask(mo, 10_000, to, id)));
    expect(await wallet(mo)).toBe(5000);
    const all = await Promise.all(Array.from({ length: 5 }, () => refusal(ask(mo, 4000, to))));
    expect(all.filter((x) => x === 'allowed')).toHaveLength(1);
    expect(await wallet(mo)).toBe(1000);
    expect(await walletBalance(db, mo)).toBe(1000);
  });

  it('won’t send to someone else’s account or reuse someone else’s request', async () => {
    const [ned, ola] = [await someone(), await someone()];
    const [mine, theirs] = [await bank(ned), await bank(ola)];
    await rich(ned, 20_000);
    await db.tx((t) => passIdCheck(t, ned));
    expect(await refusal(ask(ned, 10_000, theirs))).toMatch('somewhere to send');
    const id = crypto.randomUUID();
    await ask(ned, 10_000, mine, id);
    expect(await refusal(ask(ola, 10_000, theirs, id))).not.toBe('allowed');
  });

  it('puts every cent back when the bank says no, and the $100 rule applies again', async () => {
    const pat = await someone();
    const to = await bank(pat, '0000');
    await rich(pat, 11_250);
    await db.tx((t) => passIdCheck(t, pat));
    await ask(pat, 11_250, to);
    wait(10);
    await look(pat);
    expect(await wallet(pat)).toBe(0);
    wait(20);
    const { wallet: after } = await look(pat);
    expect(after.withdrawals[0]!.returnedAt).toBeDefined();
    expect(await wallet(pat)).toBe(11_250);
    expect(await refusal(ask(pat, 500, await bank(pat)))).toMatch('$100.00');
  });

  it('waits while payouts are paused, then says when it really went', async () => {
    const quin = await someone();
    const to = await bank(quin);
    await rich(quin, 10_000);
    await db.tx((t) => passIdCheck(t, quin));
    await ask(quin, 10_000, to);
    await db.query('update users set payouts_paused = true where id = $1', [quin]);
    wait(3600);
    expect((await look(quin)).wallet.withdrawals[0]!.sentAt).toBeUndefined();
    await db.query('update users set payouts_paused = false where id = $1', [quin]);
    const blocked = now;
    wait(2);
    expect((await look(quin)).wallet.withdrawals[0]!.sentAt).toBe(blocked.toISOString());
  });

  it('pays out everything when an account closes, even under $100', async () => {
    const [ray, sue] = [await someone(), await someone()];
    await bank(ray);
    await rich(ray, 640);
    await rich(sue, 300);
    await db.tx((t) => payOutOnClosing(t, ray, now));
    await db.tx((t) => payOutOnClosing(t, sue, now));
    expect([await wallet(ray), await wallet(sue)]).toEqual([0, 300]);
    expect((await look(ray)).wallet.withdrawals).toMatchObject([{ amount: 640, closing: true }]);
  });

  it('leaves the books and every wallet screen agreeing', async () => {
    expect(await reconcile(db)).toEqual([]);
    for (const { id } of await db.query<{ id: string }>('select user_id as id from standings')) expect(await walletBalance(db, id)).toBe(await wallet(id));
  });
});
