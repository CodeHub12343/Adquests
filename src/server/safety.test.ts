import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { rulesOn } from '@/features/admin/rules';
import { sampleAdmin } from '@/features/admin/sample';
import type { Db } from './db';
import { forgetClosed } from './forget';
import { copiedWords, hoursAwake, lookForOdd, mostShown, named } from './fraud';
import { holdOn } from './hold';
import { post } from './ledger';
import { realNumbers } from './numbers';
import { slowDown } from './pace';
import { createProfile, profileOf, setClosed, usedBrowser, type SignUpRules } from './people';
import { rulesToday, signUpRules } from './records';
import { startSession, readSession, sweep } from './sessions';
import { adminRecords, doCommand } from './staff';
import { passIdCheck } from './standing';
import { writeToUs } from './support';
import { days, minutes, refusal, testDb, userFor } from './testing';
import { walletAt } from './wallets';

const now = new Date('2026-12-24T12:00:00Z');
const rules: SignUpRules = { open: true, countries: ['United States'], age: 18, room: null };
const details = { birthday: { year: 1990, month: 2, day: 3 }, country: 'United States', interests: ['cars', 'food', 'travel'].map((id) => ({ id, often: 1, why: 'You picked this' })), learn: false, messages: false, agreed: true };

let db: Db;
let n = 0;
const join = async (name: string) => {
  const id = await db.tx((t) => userFor(t, { kind: 'email', value: `safe${++n}@mail.example` }, now));
  await createProfile(db, id, { ...details, name }, rules, now);
  return id;
};
const share = async (mark: string, ...people: string[]) => {
  for (const p of people) await usedBrowser(db, p, mark, now);
};
const paused = async (id: string) => (await db.query<{ p: boolean }>('select payouts_paused as p from users where id = $1', [id]))[0]!.p;
const cases = async (at = now) => (await adminRecords(db, at)).cases.filter((c) => c.real);
const about = async (tab: string, at = now) => (await cases(at)).find((c) => c.tab === tab);
const session = (user: string, words: string | null, at: Date, more: { ad?: string; business?: string } = {}) =>
  db.query(`insert into ad_sessions (id, user_id, ad, steps, fee, done, started_at, seen_at, ended_at, words, business_id) values (gen_random_uuid(), $1, $2, '[]', 25, 1, $3, $3, $3, $4, $5)`, [user, more.ad ?? 'orsa-one', at, words, more.business ?? null]);

beforeAll(async () => {
  db = await testDb();
  await rulesToday(db, now);
});
afterAll(() => db.close());

describe('accounts that look like one person', () => {
  it('are pointed out, and nobody is stopped until a person decides', async () => {
    const four = [await join('Ro'), await join('Ro'), await join('Sal'), await join('Tim')];
    await share('m1', ...four.slice(0, 3));
    await lookForOdd(db, now);
    expect(await cases()).toEqual([]);

    await share('m1', four[3]!);
    await lookForOdd(db, now);
    const c = (await about('One browser'))!;
    expect(c.accounts).toEqual(['Ro', 'Ro 2', 'Sal', 'Tim']);
    expect(c.verdict).toBeUndefined();
    for (const p of four) expect(await paused(p)).toBe(false);

    // Tim looks real, so he's left out.
    expect((await doCommand(db, 'ella', 'judgeCase', [c.id, 'pause', ['Tim']], now)).result).toBe('done');
    expect(await Promise.all(four.map(paused))).toEqual([true, true, true, false]);
    expect((await holdOn(db, four[0]!))!.why).toContain('same browser');
    expect(await holdOn(db, four[3]!)).toBeNull();

    // Looking again finds the same people and changes nothing.
    await lookForOdd(db, minutes(now, 20));
    expect((await about('One browser'))!.verdict).toBe('pause');

    // Closing it starts everyone's payouts again.
    await doCommand(db, 'ella', 'judgeCase', [c.id, 'fine', []], now);
    expect(await Promise.all(four.map(paused))).toEqual([false, false, false, false]);
    const said = await db.query<{ said: string }>('select said from account_events where user_id = $1 order by id', [four[0]!]);
    expect(said.map((s) => s.said).join()).toMatch(/Payouts paused: Several accounts.*Payouts started again/);
  });

  it('open again when someone new turns up', async () => {
    const fifth = await join('Uma');
    await share('m1', fifth);
    await lookForOdd(db, minutes(now, 30));
    const c = (await about('One browser'))!;
    expect(c.verdict).toBeUndefined();
    expect(c.accounts).toHaveLength(5);
  });

  it('stay paused if one of us had paused them for something else', async () => {
    const people = [await join('Vic'), await join('Wes'), await join('Xan'), await join('Yas')];
    await doCommand(db, 'ella', 'pausePayouts', [`person:${people[0]}`, true, 'Bank asked us to'], now);
    expect((await holdOn(db, people[0]!))!.why).toBe('Bank asked us to');
    await share('m2', ...people);
    await lookForOdd(db, now);
    const c = (await cases()).find((x) => x.accounts.includes('Vic'))!;
    await doCommand(db, 'ella', 'judgeCase', [c.id, 'pause', []], now);
    await doCommand(db, 'ella', 'judgeCase', [c.id, 'fine', []], now);
    expect(await Promise.all(people.map(paused))).toEqual([true, false, false, false]);
  });

  it('wait for an ID when we ask, and carry on once it’s checked', async () => {
    const people = [await join('Abe'), await join('Bea'), await join('Cas'), await join('Dot')];
    await share('m3', ...people);
    await lookForOdd(db, now);
    const c = (await cases()).find((x) => x.accounts.includes('Abe'))!;
    await db.query(`insert into standings (user_id, id_checked, points) values ($1, true, '{}')`, [people[0]]);
    await doCommand(db, 'ella', 'judgeCase', [c.id, 'id', ['Dot']], now);
    expect((await holdOn(db, people[0]!))!.kind).toBe('id');
    expect(await holdOn(db, people[3]!)).toBeNull();
    await db.tx((t) => passIdCheck(t, people[0]!));
    expect(await holdOn(db, people[0]!)).toBeNull();
  });

  it('includes the same long answer from three people, but not short ones', async () => {
    const [a, b, c] = [await join('Eli'), await join('Fay'), await join('Gus')];
    const long = 'It seems good but I would want to know how long the battery lasts in winter';
    expect(long.split(' ').length).toBeGreaterThanOrEqual(copiedWords);
    for (const p of [a, b, c]) await session(p, 'I like it', now);
    await session(a, long, now);
    await session(b, `${long}!!`, now);
    await lookForOdd(db, now);
    expect(await about('Copied answers')).toBeUndefined();
    await session(c, long.toUpperCase(), now);
    await lookForOdd(db, now);
    expect((await about('Copied answers'))!.accounts.toSorted()).toEqual(['Eli', 'Fay', 'Gus']);
  });

  it('includes ads around the clock, but not a long day', async () => {
    const [bot, keen] = [await join('Hal'), await join('Ivy')];
    for (let h = 0; h < 23; h++) await session(bot, null, minutes(now, -60 * h - 5));
    for (let h = 0; h < 16; h++) for (let i = 0; i < 4; i++) await session(keen, null, minutes(now, -60 * h - 5 - i));
    await lookForOdd(db, now);
    expect(hoursAwake).toBe(20);
    expect((await about('Never sleeps'))!.accounts).toEqual(['Hal']);
  });

  it('includes people paid by a business that uses their browser', async () => {
    const [boss, friend, stranger] = [await join('Jo'), await join('Kai'), await join('Lou')];
    const [b] = await db.query<{ id: string }>(`insert into businesses (id, made_at, name, owner_email) values (gen_random_uuid(), $1, 'Orbit Tea', 'jo@tea.example') returning id`, [now]);
    await db.query(`insert into business_members (id, business_id, user_id, name, email, role, made_at) values (gen_random_uuid(), $1, $2, 'Jo', 'jo@tea.example', 'owner', $3)`, [b!.id, boss, now]);
    await share('m4', boss, friend);
    await share('m5', stranger);
    for (const p of [friend, stranger]) await session(p, null, now, { ad: 'tea', business: b!.id });
    await lookForOdd(db, now);
    expect((await about('Their own ads'))!.accounts).toEqual(['Kai']);
  });

  it('are left alone when staff turn the job off', async () => {
    const before = (await cases()).length;
    await doCommand(db, 'ella', 'flipJob', ['fraud', false], now);
    await share('m6', await join('M1'), await join('M2'), await join('M3'), await join('M4'));
    await lookForOdd(db, now);
    expect((await cases()).length).toBe(before);
    await doCommand(db, 'ella', 'flipJob', ['fraud', true], now);
  });

  it('fit on the screen however many there are', () => {
    const all = named(Array.from({ length: 200 }, (_, i) => ({ id: String(i), name: 'Sam' })));
    expect(all.size).toBe(mostShown);
    expect([...all.keys()].at(-1)).toBe(`${200 - mostShown + 1} more`);
    expect(new Set([...all.values()].flat()).size).toBe(200);
  });
});

describe('asking someone else to look', () => {
  it('says who paused them, so another person answers', async () => {
    const id = await join('Nia');
    await doCommand(db, 'ella', 'pausePayouts', [`person:${id}`, true, 'Looks like two people'], now);
    const hold = (await holdOn(db, id))!;
    expect(hold.about).toBe('pause-20261224');
    await db.tx((t) => writeToUs(t, id, { about: hold.about, text: 'Please ask someone else to look.' }, now));
    const m = (await adminRecords(db, now)).messages.find((x) => x.real && x.from === 'Nia')!;
    expect(m.note).toContain('Ella paused them');
  });
});

describe('closed accounts', () => {
  const left = async (id: string) => ({
    contacts: (await db.query('select 1 from contacts where user_id = $1', [id])).length,
    profile: (await db.query('select 1 from profiles where user_id = $1', [id])).length,
    events: (await db.query('select 1 from account_events where user_id = $1', [id])).length,
  });

  it('are deleted after 30 days, and the payment records keep no name', async () => {
    const id = await join('Quentina');
    const me = (await readSession(db, await startSession(db, id, 'iPhone', now), now))!;
    await db.tx(async (t) => post(t, { key: 'safe:1', at: now, name: 'Test', why: 'Test', moves: [{ place: await walletAt(t, id), amount: 100 }, { place: { pot: 'outside', key: 'outside:t', name: 't' }, amount: -100 }] }));
    await session(id, 'Something only I would say', now);
    await db.query(`insert into rewards (id, user_id, amount, at, ad, step) values ('safe:1', $1, 100, $2, 'orsa-one', 'watch')`, [id, now]);
    await setClosed(db, me, true, now);

    await forgetClosed(db, days(now, 29));
    expect((await left(id)).profile).toBe(1);
    // There's still a dollar in the wallet, so it waits.
    await forgetClosed(db, days(now, 31));
    expect((await left(id)).profile).toBe(1);

    await db.tx(async (t) => post(t, { key: 'safe:2', at: now, name: 'Test', why: 'Test', moves: [{ place: await walletAt(t, id), amount: -100 }, { place: { pot: 'outside', key: 'outside:t', name: 't' }, amount: 100 }] }));
    expect(await forgetClosed(db, days(now, 31))).toBe(1);
    expect(await left(id)).toEqual({ contacts: 0, profile: 0, events: 0 });
    expect(await profileOf(db, me)).toBeNull();
    expect(await db.query('select 1 from rewards where user_id = $1', [id])).toHaveLength(1);
    expect(await db.query('select 1 from ad_sessions where user_id = $1 and words is not null', [id])).toEqual([]);
    for (const table of ['money_accounts', 'journal', 'users', 'ad_sessions', 'rewards', 'standings', 'fraud_cases']) expect(JSON.stringify(await db.query(`select * from ${table}`))).not.toMatch(/Quentina/);

    // Tidying up never trips over the records that are left.
    await sweep(db, days(now, 40));
    expect(await db.query('select 1 from users where id = $1', [id])).toHaveLength(1);
  });

  it('are kept when the person comes back in time', async () => {
    const id = await join('Rae');
    const me = (await readSession(db, await startSession(db, id, 'iPhone', now), now))!;
    await setClosed(db, me, true, now);
    await setClosed(db, me, false, days(now, 5));
    expect(await forgetClosed(db, days(now, 60))).toBe(0);
    expect((await left(id)).profile).toBe(1);
  });
});

describe('a pilot', () => {
  it('takes only as many people as there’s room for, even all at once', async () => {
    const [{ n: open } = { n: 0 }] = await db.query<{ n: number }>('select count(*)::int as n from profiles p join users u on u.id = p.user_id where u.closed_at is null and u.sample is null');
    const small = { ...rules, room: open + 2 };
    const ids = await Promise.all([1, 2, 3, 4, 5].map((i) => db.tx((t) => userFor(t, { kind: 'email', value: `room${i}@mail.example` }, now))));
    const got = await Promise.all(ids.map((id) => refusal(db.tx((t) => createProfile(t, id, { ...details, name: 'Pia' }, small, now)))));
    expect(got.filter((g) => g === 'allowed')).toHaveLength(2);
    expect(got.filter((g) => g.includes('full'))).toHaveLength(3);
  });

  it('starts with no limit, even in records from before there was one', async () => {
    expect((await signUpRules(db, now)).room).toBeNull();
    const old = sampleAdmin(now);
    delete (old.rules as Partial<typeof old.rules>).room;
    expect(rulesOn(old, now).room).toBeNull();
  });
});

describe('too many requests', () => {
  it('are stopped for a minute', () => {
    const at = 1_000_000;
    expect(Array.from({ length: 5 }, () => slowDown('someone', 5, at)).every(Boolean)).toBe(true);
    expect(slowDown('someone', 5, at)).toBe(false);
    expect(slowDown('someone else', 5, at)).toBe(true);
    expect(slowDown('someone', 5, at + 60_000)).toBe(true);
  });
});

describe('the company’s own numbers', () => {
  it('count real people and leave out samples', async () => {
    const list = (await realNumbers(db, minutes(now, 1))).flatMap((g) => g.list);
    const latest = (name: string) => list.find((x) => x.name === name)!.weeks.at(-1);
    const [{ n: people } = { n: 0 }] = await db.query<{ n: number }>('select count(*)::int as n from profiles');
    expect(latest('Signed up')).toBe(people);
    expect(latest('What a typical person earns')).toBe(1);
    expect(latest('Payouts that arrive')).toBeNull();
    expect(list.every((x) => x.weeks.length === 12)).toBe(true);
    await db.query(`update users set sample = 'test' || id where id in (select user_id from profiles limit 1)`);
    expect((await realNumbers(db, minutes(now, 1)))[0]!.list[0]!.weeks.at(-1)).toBe(people - 1);
  });
});
