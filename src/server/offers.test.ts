import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Rank } from '@/data/ranks';
import { anyone } from '@/features/business/audience';
import { freeIn, spentOn } from '@/features/business/money';
import { blankPlan, question } from '@/features/business/plan';
import type { Campaign, Plan } from '@/features/business/types';
import { businessView, doBusiness, saveBusiness, openBooks } from './campaigns';
import { businessById } from './businesses';
import { markAnswer } from './ai/marking';
import type { Db } from './db';
import { dislikeAd, finishStep, keepWatching, startAd, stopAd } from './earning';
import { balanceAt, reconcile } from './ledger';
import { decideAd } from './realMoney';
import { rulesToday } from './records';
import { standingOf } from './standing';
import { ids, setSample } from './samples';
import { adminRecords, doCommand } from './staff';
import { payIn, refusal, testDb } from './testing';
import * as act from '@/features/business/actions';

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
async function shop(name = 'Kettle') {
  const user = crypto.randomUUID();
  const email = `boss${made++}@shop.example`;
  await db.query('insert into users (id) values ($1)', [user]);
  await db.query(`insert into contacts (kind, value, user_id, confirmed_at) values ('email', $1, $2, now())`, [email, user]);
  const [b] = await db.query<{ id: string }>(`insert into businesses (name, owner_name, owner_email, joined_at, website_checked, id_checked, passed_at, made_at) values ($2, 'Clara', $1, now(), true, true, now(), '2026-01-01') returning id`, [email, name]);
  await db.query(`insert into business_members (business_id, user_id, name, email, role, joined_at) values ($1, $2, 'Clara', $3, 'owner', now())`, [b!.id, user, email]);
  return { user, id: b!.id };
}

type Who = { born?: string; region?: string | null; languages?: string[]; interests?: [string, number][]; rank?: Rank };
async function someone({ born = '1990-01-01', region = null, languages = ['English'], interests = [['wellness', 1]], rank = 'Silver' }: Who = {}) {
  const id = crypto.randomUUID();
  await db.query('insert into users (id) values ($1)', [id]);
  await db.query(`insert into profiles (user_id, name, birthday, country, settings, security, agreed_at, joined_at, region, languages) values ($1, 'Ann', $2::date, 'United States', '{}', '{}', now(), now(), $3, $4::jsonb)`, [id, born, region, JSON.stringify(languages)]);
  for (const [place, [topic, often]] of interests.entries()) await db.query(`insert into interests (user_id, place, topic, often, why) values ($1, $2, $3, $4, 'You picked this')`, [id, place, topic, often]);
  await db.query(`insert into standings (user_id, rank, reached, points, friends) values ($1, $2, '{}', '{"finishing":0,"facts":0,"thought":0,"real":14,"skills":0}', '[]')`, [id, rank]);
  return id;
}

async function film(business: string, seconds = 20, video = true) {
  const [m] = await db.query<{ id: string }>('insert into media (business_id, name, video, size, got, type, seconds, made_at, ready_at) values ($1, $2, $3, 1000, 1000, $4, $5, $6, $6) returning id', [business, video ? 'ad.mp4' : 'ad.png', video, video ? 'video/mp4' : 'image/png', video ? seconds : null, now]);
  return m!.id;
}

const ok = (q: ReturnType<typeof question>) => ({ ...q, ok: true });
const ask = () => [ok(question('fact', 'What’s it made from?', ['Tin', 'Clay', 'Glass'])), ok(question('fact', 'What does it cost?', ['$20', '$40'])), ok(question('stars', 'How was it?')), ok(question('open', 'What’s missing?'))];

/** Sends a campaign through every real door until it's running. */
async function running(b: { user: string; id: string }, part: Partial<Plan> = {}) {
  const does = (name: string, ...args: unknown[]) => db.tx((t) => doBusiness(t, b.user, { name, args }, now));
  const id = crypto.randomUUID();
  const file = part.file === undefined ? { id: await film(b.id), name: 'ad.mp4', video: true } : part.file;
  const starts = now.toISOString().slice(0, 10);
  const plan: Plan = { ...blankPlan(now), name: 'Kettle One', about: 'A kettle that whistles in tune.', seconds: 20, captions: true, said: [{ at: 0, text: 'Listen to this' }, { at: 10, text: 'Kettle One' }], questions: ask(), pay: [50, 75, 50, 75], budget: 50_000, daily: 0, starts, ends: '2027-06-01', ...part, file };
  await payIn(db, b.user, plan.budget, 'card', now);
  await does('newDraft', id, plan);
  await does('send', id);
  await db.tx((t) => decideAd(t, `campaign:${id}`, 'yes', '', now));
  await does('start', id);
  return id;
}
const offers = async (who: string) => (await db.tx((t) => standingOf(t, who, now))).offers.map((o) => o.id);
const start = (who: string, ad: string) => db.tx((t) => startAd(t, who, { ad }, now));
/** The same two halves as the real request: anything they wrote is read first, then the money moves. */
const step = async (who: string, id: string, name: string, value?: unknown) => {
  const body = { id, step: name, value };
  const mark = await markAnswer(db, who, body, now);
  return db.tx((t) => finishStep(t, who, body, now, mark));
};
const beat = (who: string, id: string, at: number) => db.tx((t) => keepWatching(t, who, { id, at }, now));
const campaign = async (user: string, id: string) => (await db.tx((t) => businessView(t, user, now)))!.kept.campaigns.find((c) => c.id === id)!;
const wallet = (who: string) => balanceAt(db, `person:${who}:wallet`);
const books = async (id: string) => [await balanceAt(db, `campaign:${id}:free`), await balanceAt(db, `campaign:${id}:held`)];
async function watch(who: string, id: string, seconds = 20) {
  for (let at = 4; at <= seconds; at += 4) {
    wait(4);
    await beat(who, id, at);
  }
  return step(who, id, 'watch');
}
async function all(who: string, ad: string) {
  const s = await start(who, ad);
  await watch(who, s.id);
  await step(who, s.id, 'question', 'Tin');
  await step(who, s.id, 'question', '$20');
  await step(who, s.id, 'rate', 4);
  return step(who, s.id, 'more', 'A longer lead please');
}

describe('who sees a campaign', () => {
  it('shows it to the people it’s for, and nobody else', async () => {
    const b = await shop();
    const c = await running(b, { audience: { ...anyone, from: 25, to: 40, places: ['South'], likes: ['Running'], languages: ['Spanish'] } });
    const fits: Who = { region: 'South', languages: ['Spanish', 'English'] };
    expect(await offers(await someone(fits))).toEqual([c]);
    expect(await offers(await someone({ ...fits, born: '2005-01-01' }))).toEqual([]);
    expect(await offers(await someone({ ...fits, born: '1970-01-01' }))).toEqual([]);
    expect(await offers(await someone({ ...fits, region: 'West' }))).toEqual([]);
    expect(await offers(await someone({ ...fits, region: null }))).toEqual([]);
    expect(await offers(await someone({ ...fits, languages: ['English'] }))).toEqual([]);
    expect(await offers(await someone({ ...fits, interests: [['cars', 2]] }))).toEqual([]);
    // They've said they hardly ever want it.
    expect(await offers(await someone({ ...fits, interests: [['wellness', 0]] }))).toEqual([]);
    expect(await refusal(start(await someone({ region: 'West' }), c))).toMatch('isn’t here');
    await db.tx((t) => doBusiness(t, b.user, { name: 'stop', args: [c] }, now));
  });

  it('keeps it from the business’s own team, lower ranks, people on a break, and anyone who said no', async () => {
    const b = await shop();
    const c = await running(b);
    const [ann, low, resting] = [await someone(), await someone({ rank: 'Explorer' }), await someone()];
    expect(await offers(ann)).toEqual([c]);
    expect(await offers(low)).toEqual([]);
    await db.query('update profiles set paused = true where user_id = $1', [resting]);
    expect(await offers(resting)).toEqual([]);
    expect(await refusal(start(resting, c))).toMatch('isn’t here');
    await db.query(`insert into business_members (business_id, user_id, name, email, role, joined_at) values ($1, $2, 'Ann', 'ann@shop.example', 'reports', now())`, [b.id, ann]);
    expect(await offers(ann)).toEqual([]);
    expect(await refusal(start(ann, c))).toMatch('isn’t here');
    const bo = await someone();
    await db.tx((t) => dislikeAd(t, bo, { ad: c }, now));
    expect(await offers(bo)).toEqual([]);
    await db.tx((t) => doBusiness(t, b.user, { name: 'pause', args: [c] }, now));
    expect(await offers(await someone())).toEqual([]);
    await db.tx((t) => doBusiness(t, b.user, { name: 'stop', args: [c] }, now));
  });

  it('never tells anyone which answer is right', async () => {
    const b = await shop();
    const c = await running(b);
    const ann = await someone();
    const [ad] = (await db.tx((t) => standingOf(t, ann, now))).offers;
    expect(JSON.stringify(ad)).not.toMatch(/"right"/);
    expect(ad!.milestones[1]!.asks!.map((a) => a.options!.map((o) => o.label).sort())).toEqual([['Clay', 'Glass', 'Tin'], ['$20', '$40']]);
    expect(ad!.real!.file).toMatch(/^\/api\/media\//);
    expect(JSON.stringify(await start(ann, c))).not.toMatch(/Tin|right/);
    await db.tx((t) => doBusiness(t, b.user, { name: 'stop', args: [c] }, now));
  });

  it('stops at the daily limit and at the most people', async () => {
    const b = await shop();
    // One person costs $3.13 or so, with our fee.
    const c = await running(b, { daily: 700 });
    await all(await someone(), c);
    await all(await someone(), c);
    const third = await someone();
    expect(await offers(third)).toEqual([]);
    expect(await refusal(start(third, c))).toMatch('isn’t here');
    wait(24 * 3600);
    expect(await offers(third)).toEqual([c]);
    await db.tx((t) => doBusiness(t, b.user, { name: 'stop', args: [c] }, now));
    const d = await running(b, { most: 1 });
    await start(await someone(), d);
    expect(await offers(await someone())).not.toContain(d);
    await db.tx((t) => doBusiness(t, b.user, { name: 'stop', args: [d] }, now));
  });

  it('starts by itself on its day, and ends after its last one', async () => {
    const b = await shop();
    const does = (name: string, ...args: unknown[]) => db.tx((t) => doBusiness(t, b.user, { name, args }, now));
    const id = crypto.randomUUID();
    const plan = { ...blankPlan(now), name: 'Soon', about: 'Soon.', seconds: 20, captions: true, said: [{ at: 0, text: 'Hi' }], questions: ask(), pay: [50, 75, 50, 75], budget: 50_000, daily: 0, starts: '2026-12-28', ends: '2026-12-29', file: { id: await film(b.id), name: 'ad.mp4', video: true } } as Plan;
    await payIn(db, b.user, 50_000, 'card', now);
    await does('newDraft', id, plan);
    await does('send', id);
    await db.tx((t) => decideAd(t, `campaign:${id}`, 'yes', '', now));
    const ann = await someone();
    expect(await offers(ann)).toEqual([]);
    now = new Date('2026-12-28T12:00:00Z');
    expect(await offers(ann)).toEqual([id]);
    now = new Date('2026-12-30T12:00:00Z');
    expect(await offers(ann)).toEqual([]);
    expect((await campaign(b.user, id)).status).toBe('cancelled');
  });
});

describe('watching a real ad', () => {
  it('only counts time that has really passed', async () => {
    const b = await shop();
    const c = await running(b);
    const ann = await someone();
    const s = await start(ann, c);
    expect(await step(ann, s.id, 'watch')).toEqual({ landed: false, early: true });
    wait(4);
    await beat(ann, s.id, 20);
    expect(await step(ann, s.id, 'watch')).toEqual({ landed: false, early: true });
    // Going quiet for a minute doesn't count as a minute of watching.
    wait(5);
    await beat(ann, s.id, 9);
    wait(60);
    await beat(ann, s.id, 9);
    expect(await step(ann, s.id, 'watch')).toEqual({ landed: false, early: true });
    expect(await wallet(ann)).toBe(0);
    wait(11);
    expect(await step(ann, s.id, 'watch')).toEqual({ landed: true, done: 1 });
    expect(await wallet(ann)).toBe(50);
    await db.tx((t) => doBusiness(t, b.user, { name: 'stop', args: [c] }, now));
  });

  it('won’t count two ads at the same time', async () => {
    const b = await shop();
    const [c, d] = [await running(b), await running(b)];
    const ann = await someone();
    const [one, two] = [await start(ann, c), await start(ann, d)];
    for (let at = 4; at <= 20; at += 4) {
      wait(2);
      await beat(ann, one.id, at);
      wait(2);
      await beat(ann, two.id, at);
    }
    expect((await step(ann, one.id, 'watch')).landed).toBe(false);
    expect((await step(ann, two.id, 'watch')).landed).toBe(false);
    for (const x of [c, d]) await db.tx((t) => doBusiness(t, b.user, { name: 'stop', args: [x] }, now));
  });

  it('carries on from where they were, without counting time away', async () => {
    const b = await shop();
    const c = await running(b);
    const ann = await someone();
    const s = await start(ann, c);
    wait(8);
    await beat(ann, s.id, 8);
    wait(600);
    expect((await start(ann, c)).watched).toBeCloseTo(8, 1);
    wait(5);
    expect((await step(ann, s.id, 'watch')).landed).toBe(false);
    wait(7);
    expect((await step(ann, s.id, 'watch')).landed).toBe(true);
    await db.tx((t) => doBusiness(t, b.user, { name: 'stop', args: [c] }, now));
  });
});

describe('paying from a campaign', () => {
  it('sets it aside, pays each step, and adds up everywhere', async () => {
    const b = await shop();
    const c = await running(b, { pay: [33, 33, 33, 33] });
    const [free] = await books(c);
    const ann = await someone();
    const before = await balanceAt(db, 'ours');
    const s = await start(ann, c);
    expect(await books(c)).toEqual([free! - 168, 168]);
    await watch(ann, s.id);
    expect(await step(ann, s.id, 'question', 'Clay')).toEqual({ landed: false });
    expect(await step(ann, s.id, 'question', 'Tin')).toEqual({ landed: false, asked: 1 });
    expect(await step(ann, s.id, 'question', '$20')).toEqual({ landed: true, done: 2 });
    // Asking again pays nothing more.
    expect(await step(ann, s.id, 'question', '$20')).toEqual({ landed: true, done: 2 });
    await step(ann, s.id, 'rate', 1);
    expect(await step(ann, s.id, 'more', 'It could be cheaper')).toEqual({ landed: true, done: 4 });
    expect(await wallet(ann)).toBe(132);
    expect(await balanceAt(db, 'ours')).toBe(before + 33);
    expect(await books(c)).toEqual([free! - 165, 0]);
    const seen = await campaign(b.user, c);
    expect([spentOn(seen), freeIn(seen), seen.held]).toEqual([165, free! - 165, { people: 0, amount: 0 }]);
    expect(seen.results).toMatchObject({ started: 1, firstTry: 0, stars: [0, 0, 0, 0, 1], wrote: [{ text: 'It could be cheaper' }] });
    // First tries only: the second go at the first question isn't counted.
    expect(seen.results!.sets.find((x) => x.question.startsWith('What’s it made'))!.answers.map((a) => a.people)).toEqual([0, 1, 0]);
    // One person's age would give them away.
    expect(seen.results!.sets.some((x) => x.tab === 'Who')).toBe(false);
    const { kept } = (await db.tx((t) => businessView(t, b.user, now)))!;
    expect(kept.bills[0]!.lines).toEqual([{ campaign: c, name: 'Kettle One', people: 1, earned: 132 }]);
    expect(kept.days.at(-1)!.people).toBe(1);
    const mine = await db.tx((t) => standingOf(t, ann, now));
    expect(mine.wallet.entries.map((e) => 'about' in e.from && e.from.about!.brand)).toEqual(Array(4).fill('Kettle One'));
    // Each person is only asked once.
    expect(mine.offers).toEqual([]);
    wait(48 * 3600);
    expect(await refusal(start(ann, c))).toMatch('isn’t here');
    expect(await reconcile(db)).toEqual([]);
  });

  it('gives back what wasn’t earned, to the wallet when the campaign is over', async () => {
    const b = await shop();
    const c = await running(b);
    const [free] = await books(c);
    const [ann, bo] = [await someone(), await someone()];
    const s = await start(ann, c);
    await watch(ann, s.id);
    await db.tx((t) => stopAd(t, ann, { id: s.id }, now));
    expect(await wallet(ann)).toBe(50);
    expect(await books(c)).toEqual([free! - 63, 0]);

    const late = await start(bo, c);
    await db.tx((t) => doBusiness(t, b.user, { name: 'stop', args: [c] }, now));
    const readyThen = await balanceAt(db, `business:${b.id}:ready`);
    // The campaign has ended, but someone halfway through still gets what they were promised.
    await watch(bo, late.id);
    expect(await wallet(bo)).toBe(50);
    await db.tx((t) => stopAd(t, bo, { id: late.id }, now));
    expect(await books(c)).toEqual([0, 0]);
    expect(await balanceAt(db, `business:${b.id}:ready`)).toBe(readyThen + 314 - 62);
    expect(await reconcile(db)).toEqual([]);
  });

  it('never promises more than there is, however many people start together', async () => {
    const b = await shop();
    const c = await running(b, { budget: 10_000 });
    const crowd = await Promise.all(Array.from({ length: 40 }, () => someone()));
    const got = await Promise.all(crowd.map((w) => refusal(start(w, c))));
    expect(got.filter((x) => x === 'allowed')).toHaveLength(Math.floor(10_000 / 314));
    expect((await books(c))[0]).toBeGreaterThanOrEqual(0);
    expect(await reconcile(db)).toEqual([]);
  });

  it('keeps the price someone was shown when the business changes it', async () => {
    const b = await shop();
    const c = await running(b);
    const ann = await someone();
    const s = await start(ann, c);
    const now_ = (await campaign(b.user, c)).plan;
    await db.tx((t) => doBusiness(t, b.user, { name: 'edit', args: [c, { ...now_, pay: [10, 10, 10, 10] }] }, now));
    await db.tx((t) => doBusiness(t, b.user, { name: 'send', args: [c] }, now));
    await watch(ann, s.id);
    expect(await wallet(ann)).toBe(50);
    expect((await start(await someone(), c)).steps.map((x) => x.reward)).toEqual([10, 10, 10, 10]);
  });

  it('pays a paused question’s step along with watching', async () => {
    const b = await shop();
    const c = await running(b);
    const change = (f: (x: Parameters<typeof act.halt>[0], one: Campaign) => ReturnType<typeof act.halt>) =>
      db.tx(async (t) => {
        const was = await openBooks(t, (await businessById(t, b.id))!, now);
        await saveBusiness(t, b.id, was, f(was, was.campaigns.find((x) => x.id === c)!)!, now);
      });
    await change((x, one) => act.hushQuestion(x, c, one.plan.questions[2]!.id, true));
    const ann = await someone();
    const s = await start(ann, c);
    expect(s.steps.map((x) => [x.id, x.reward])).toEqual([['watch', 100], ['question', 75], ['more', 75]]);
    await watch(ann, s.id);
    expect(await wallet(ann)).toBe(100);
    await change((x) => act.halt(x, c, true));
    expect(await offers(await someone())).not.toContain(c);
    // Ann had already started, so she carries on.
    expect(await step(ann, s.id, 'question', 'Tin')).toEqual({ landed: false, asked: 1 });
    expect(await reconcile(db)).toEqual([]);
  });

  it('checks every answer', async () => {
    const b = await shop();
    const c = await running(b);
    const ann = await someone();
    const s = await start(ann, c);
    await watch(ann, s.id);
    expect(await refusal(step(ann, s.id, 'question', 'Gold'))).toMatch('Pick one');
    expect(await refusal(step(ann, s.id, 'rate', 5))).toMatch('isn’t open');
    await step(ann, s.id, 'question', 'Tin');
    await step(ann, s.id, 'question', '$20');
    expect(await refusal(step(ann, s.id, 'rate', 9))).toMatch('Tap a star');
    await step(ann, s.id, 'rate', 5);
    expect(await refusal(step(ann, s.id, 'more', 'ok'))).toMatch('few more words');
    expect(await refusal(step(await someone(), s.id, 'more', 'Not my session at all'))).toMatch('has ended');
    expect((await campaign(b.user, c)).results!.firstTry).toBe(1);
  });
});

describe('what staff can stop', () => {
  const ella = (name: string, ...args: unknown[]) => doCommand(db, 'ella', name, args, now);
  it('takes an ad away from new people, and lets anyone halfway finish', async () => {
    const b = await shop('Stoppers');
    const id = await running(b);
    const [ann, bo] = [await someone(), await someone()];
    const s = await start(ann, id);
    expect((await adminRecords(db, now)).live.find((l) => l.id === `campaign:${id}`)).toMatchObject({ name: 'Kettle One', business: 'Stoppers', real: true });
    expect((await ella('stopAd', `campaign:${id}`, true)).result).toBe('done');
    expect(await offers(bo)).not.toContain(id);
    expect(await refusal(start(bo, id))).toBeTruthy();
    for (let at = 5; at <= 20; at += 5) wait(5), await beat(ann, s.id, at);
    expect(await step(ann, s.id, 'watch')).toMatchObject({ landed: true });
    expect((await ella('stopAd', `campaign:${id}`, true)).result).toBe('rule');
    expect((await ella('stopAd', `campaign:${id}`, false)).result).toBe('done');
    expect(await offers(bo)).toContain(id);
    expect((await db.query<{ data: { live: { real?: true }[] } }>('select data from admin_records'))[0]!.data.live.some((l) => l.real)).toBe(false);
    await reconcile(db);
  });

  it('shows staff the real file and its captions before they decide', async () => {
    const b = await shop('Filmers');
    const file = { id: await film(b.id, 20), name: 'ad.mp4', video: true };
    const does = (name: string, ...args: unknown[]) => db.tx((t) => doBusiness(t, b.user, { name, args }, now));
    const id = crypto.randomUUID();
    await payIn(db, b.user, 50_000, 'card', now);
    await does('newDraft', id, { ...blankPlan(now), name: 'Kettle Two', about: 'It whistles.', seconds: 20, captions: true, said: [{ at: 0, text: 'Listen' }], questions: ask(), pay: [50, 75, 50, 75], budget: 50_000, file: { ...file, seconds: 5, name: 'made-up.mp4' } });
    await does('send', id);
    const c = (await adminRecords(db, now)).ads.find((a) => a.id === `campaign:${id}`)!;
    expect(c).toMatchObject({ file: { url: `/api/media/${file.id}`, video: true }, said: [{ at: 0, text: 'Listen' }] });
    // The name comes from what was uploaded, whatever the page said.
    expect(c.claims.some((x) => x.name === 'ad.mp4')).toBe(true);
    const other = await shop('Thieves');
    expect(await refusal(db.tx((t) => doBusiness(t, other.user, { name: 'newDraft', args: [crypto.randomUUID(), { ...blankPlan(now), file }] }, now)))).toMatch('isn’t here');
  });

  it('puts a real video behind the sample campaign', async () => {
    await db.tx((t) => setSample(t, { as: 'strido', draft: true }, now));
    const kept = (await businessView(db, ids.maya, now))!.kept.campaigns;
    expect(kept.find((c) => c.id === 'light-as-air')!.plan).toMatchObject({ seconds: 20, file: { seconds: 20, video: true } });
    expect(kept[0]!.plan).toMatchObject({ name: 'Strido Trail 2', file: { seconds: 30 } });
    await reconcile(db);
  });

  it('has a real ad ready for the sample person, whoever was tried first', async () => {
    const light = async () => (await db.tx((t) => standingOf(t, ids.person, now))).offers.find((o) => o.id === 'light-as-air');
    await db.tx((t) => setSample(t, { as: 'person' }, now));
    expect(await light()).toMatchObject({ real: { video: true, file: expect.stringContaining('/api/media/') } });
    // One set up before ads could be uploaded gets its film, and keeps everything else.
    await db.query(`update campaigns set data = data #- '{plan,file,id}' where id = 'light-as-air'`);
    const before = (await businessView(db, ids.maya, now))!.kept.entries.length;
    await db.tx((t) => setSample(t, { as: 'person' }, now));
    expect((await light())?.real?.file).toContain('/api/media/');
    expect((await businessView(db, ids.maya, now))!.kept.entries).toHaveLength(before);
    await reconcile(db);
  });
});
