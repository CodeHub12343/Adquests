import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { Db } from './db';
import { balanceAt, closeAccounts, outside, post, reconcile, type Place } from './ledger';
import { refusal, testDb } from './testing';

const now = new Date('2026-12-24T12:00:00Z');
const card = outside('card', 'A card');
const wallet = (who: string): Place => ({ pot: 'wallets', key: `test:${who}`, name: `${who}’s wallet` });
const pay = (key: string, from: Place, to: Place, amount: number) => ({ key, at: now, name: key, why: 'Test', moves: [{ place: from, amount: -amount }, { place: to, amount }] });

let db: Db;
beforeAll(async () => {
  db = await testDb();
}, 60_000);
afterAll(() => db.close());

const give = (key: string, from: Place, to: Place, amount: number) => db.tx((t) => post(t, pay(key, from, to, amount)));

describe('the books', () => {
  it('moves money from one place to another', async () => {
    expect(await give('a1', card, wallet('ann'), 5000)).toBe(true);
    expect(await give('a2', wallet('ann'), wallet('ben'), 1250)).toBe(true);
    expect([await balanceAt(db, 'test:ann'), await balanceAt(db, 'test:ben'), await balanceAt(db, 'outside:card')]).toEqual([3750, 1250, -5000]);
  });

  it('does the same thing once, however often it’s asked', async () => {
    const all = await Promise.all(Array.from({ length: 8 }, () => give('once', card, wallet('ann'), 100)));
    expect(all.filter(Boolean)).toHaveLength(1);
    expect(await balanceAt(db, 'test:ann')).toBe(3850);
  });

  it('never lets anyone spend what isn’t there, even all at once', async () => {
    await give('c0', card, wallet('cat'), 1000);
    const all = await Promise.all(Array.from({ length: 6 }, (_, i) => refusal(give(`c${i + 1}`, wallet('cat'), wallet('dan'), 400))));
    expect(all.filter((x) => x === 'allowed')).toHaveLength(2);
    expect(await balanceAt(db, 'test:cat')).toBe(200);
    expect(await balanceAt(db, 'test:dan')).toBe(800);
  });

  it('leaves nothing behind when something fails halfway', async () => {
    const before = await db.query('select count(*)::int as n from journal');
    const work = db.tx(async (t) => {
      await post(t, pay('half', card, wallet('ann'), 700));
      throw new Error('stop');
    });
    expect(await refusal(work)).toBe('stop');
    expect(await db.query('select count(*)::int as n from journal')).toEqual(before);
  });

  it('refuses entries that don’t add up, in the app and in the database', async () => {
    const wrong = { ...pay('w', card, wallet('ann'), 100), moves: [{ place: card, amount: -100 }, { place: wallet('ann'), amount: 101 }] };
    expect(await refusal(db.tx((t) => post(t, wrong)))).toMatch('add up');
    const raw = (moves: [number, number][]) =>
      db.tx(async (t) => {
        const [e] = await t.query<{ id: string }>(`insert into journal (key, at, name, why) values (gen_random_uuid()::text, now(), 'x', 'x') returning id`);
        for (const [account, amount] of moves) await t.query('insert into journal_moves (entry, account, amount) values ($1, $2, $3)', [e!.id, account, amount]);
      });
    const ids = (await db.query<{ id: number }>(`select id::int as id from money_accounts where key in ('outside:card', 'test:ann') order by id`)).map((a) => a.id);
    expect(await refusal(raw([[ids[0]!, -100], [ids[1]!, 99]]))).toMatch('add up');
    expect(await refusal(raw([]))).toMatch('add up');
    // Adding to an old entry would unbalance it, so that's refused too.
    expect(await refusal(db.query(`insert into journal_moves (entry, account, amount) select id, $1, 5 from journal where key = 'a2'`, [ids[0]]))).toMatch('add up');
  });

  it('can’t be edited, emptied or removed', async () => {
    for (const sql of [
      `update journal set name = 'x'`,
      'delete from journal',
      'truncate journal cascade',
      'update journal_moves set amount = amount + 1',
      'delete from journal_moves',
      'truncate journal_moves',
      'delete from money_accounts',
      'truncate money_accounts cascade',
      'update money_accounts set balance = balance + 1',
      `update money_accounts set pot = 'ours'`,
      `update money_accounts set closed_at = now() where key = 'test:ann'`,
      `insert into money_accounts (pot, key, name, balance) values ('wallets', 'rich', 'x', 100)`,
    ])
      expect(await refusal(db.query(sql)), sql).not.toBe('allowed');
  });

  it('closes a sample’s accounts and opens new ones', async () => {
    await give('s1', card, wallet('sam'), 900);
    await db.tx((t) => closeAccounts(t, ['test:sam'], 'Sam', now));
    expect(await balanceAt(db, 'test:sam')).toBe(0);
    await give('s2', card, wallet('sam'), 300);
    expect(await balanceAt(db, 'test:sam')).toBe(300);
    expect(await db.query(`select 1 from money_accounts where key = 'test:sam'`)).toHaveLength(2);
  });

  it('still adds up at the end', async () => {
    expect(await reconcile(db)).toEqual([]);
  });
});
