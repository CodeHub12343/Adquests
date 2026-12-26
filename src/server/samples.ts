import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { nearlyGold, samplePerson, sampleProgress } from '@/features/account/samplePerson';
import { awaitingCheck, unsent } from '@/features/business/actions';
import { freeIn, readyToSpend, whereMoneyIs } from '@/features/business/money';
import { examplePlan } from '@/features/business/plan';
import { strido } from '@/features/business/sample';
import type { Business, Plan } from '@/features/business/types';
import { balanceOf, beingChecked } from '@/features/wallet/ledger';
import { sampleThread } from '@/features/support/threads';
import { sampleWallet } from '@/features/wallet/sample';
import { sum } from '@/lib/money';
import { doBusiness, freeAt, goingBackAt, heldAt, readyAt, restOf } from './campaigns';
import type { Db } from './db';
import { isDemo } from './demo';
import { sampleHeld, settleHeld, stopAdsOf, stopEveryAd } from './earning';
import { writePiece } from './mediaFiles';
import { closeAccounts, outside, post } from './ledger';
import { practiceFee } from './pay/practice';
import { oneOf, Refused, type Body } from './refused';
import { sampleMorning } from './records';
import { walletAt } from './wallets';

/** SAMPLE: people whose written answers are waiting for our staff, so there's something to read. */
const writers = [
  { id: '00000000-0000-4000-8000-000000000021', name: 'Kofi', email: 'kofi@person.example', ago: 5.2, words: 'too dear', why: 'unsure', sure: 62 },
  { id: '00000000-0000-4000-8000-000000000022', name: 'Ines', email: 'ines@person.example', ago: 3.1, words: 'Honestly I wouldn’t buy one. My street has nowhere to charge it and the ad never says how long that takes.', why: 'same' },
  { id: '00000000-0000-4000-8000-000000000023', name: 'Bram', email: 'bram@person.example', ago: 0.7, words: 'good good good good good', why: 'no' },
] as const;

export const sampleNames = ['person', 'strido', 'new-business', 'ella', 'helen'] as const;

// Always the same people, so trying them again replaces them instead of filling the database.
export const ids = { person: '00000000-0000-4000-8000-000000000001', maya: '00000000-0000-4000-8000-000000000002', newcomer: '00000000-0000-4000-8000-000000000003', strido: '00000000-0000-4000-8000-000000000012', fresh: '00000000-0000-4000-8000-000000000013' };
const json = JSON.stringify;
const ago = (now: Date, hours: number) => new Date(now.getTime() - hours * 3_600_000);

/** Takes away what a sample person did. Their old entries stay in the books, and their accounts are emptied and closed. */
async function clearMoney(db: Db, user: string, now: Date) {
  await stopEveryAd(db, user, now);
  await settleHeld(db, { user }, now);
  await db.query(`delete from practice_pay where kind in ('out', 'undo') and ref in (select id::text from withdrawals where user_id = $1)`, [user]);
  await closeAccounts(db, [`person:${user}:`], 'a sample wallet', now);
  for (const table of ['ad_sessions', 'rewards', 'withdrawals', 'payees', 'pay_accounts', 'standings']) await db.query(`delete from ${table} where user_id = $1`, [user]);
}

async function fillWallet(db: Db, kind: 'almost' | 'ready' | 'gold', now: Date) {
  const wallet = sampleWallet(kind === 'ready' ? 'ready' : 'almost', now);
  const p = sampleProgress();
  await db.query('insert into standings (user_id, rank, reached, points, friends) values ($1, $2, $3::jsonb, $4::jsonb, $5::jsonb)', [ids.person, p.rank, json(p.reached), json(kind === 'gold' ? nearlyGold : p.points), json(p.friends)]);
  for (const a of wallet.accounts) await db.query('insert into payees (id, user_id, kind, last4) values ($1, $2, $3, $4)', [a.id, ids.person, a.kind, a.last4]);
  for (const e of wallet.entries) await db.query('insert into rewards (id, user_id, amount, at, ad, step, friend, checking) values ($1, $2, $3, $4, $5, $6, $7, $8)', [e.id, ids.person, e.amount, e.at, 'ad' in e.from ? e.from.ad : null, 'ad' in e.from ? e.from.step : null, 'friend' in e.from ? e.from.friend : null, !!e.checking]);
  const [balance, checking] = [balanceOf(wallet), beingChecked(wallet)];
  await post(db, { key: `sample:${crypto.randomUUID()}`, at: now, name: 'Set up a sample wallet', why: 'So the app can be tried with money already in it.', moves: [
    { place: outside('samples', 'Sample money'), amount: -(balance + checking) },
    { place: await walletAt(db, ids.person), amount: balance },
    { place: { pot: 'sorting', key: `person:${ids.person}:checking`, name: `${samplePerson.name}’s reward being checked` }, amount: checking },
  ] });
}

async function person(db: Db, kind: 'almost' | 'ready' | 'gold', now: Date) {
  await clearMoney(db, ids.person, now);
  await db.query('delete from users where id = $1', [ids.person]);
  const joined = new Date(now.getFullYear(), now.getMonth() - 9, 1);
  await db.query(`insert into users (id, made_at, sample) values ($1, $2, 'person')`, [ids.person, joined]);
  await db.query(`insert into contacts (kind, value, user_id, confirmed_at) values ('email', 'ella@person.example', $1, $2) on conflict (kind, value) do update set user_id = excluded.user_id`, [ids.person, joined]);
  const p = samplePerson;
  await db.query(`insert into profiles (user_id, name, birthday, country, learn, planet, settings, security, agreed_at, joined_at, region, languages) values ($1, $2, '1998-05-14', $3, $4, $5, $6::jsonb, $7::jsonb, $8, $8, $9, $10::jsonb)`, [ids.person, p.name, p.country, p.learn, p.planet, json(p.settings), json(p.security), joined, p.region, json(p.languages)]);
  for (const [place, i] of p.interests.entries()) await db.query('insert into interests (user_id, place, topic, often, why) values ($1, $2, $3, $4, $5)', [ids.person, place, i.id, i.often, i.why]);
  // Two other places Ella is signed in, one of them a stranger's. Their tokens are random, so nobody can use them.
  const device = (name: string, kind: string, place: string, at: Date, known: boolean) =>
    db.query(`insert into sessions (token, user_id, made_at, seen_at, ends_at, device, kind, place, known) values (gen_random_uuid()::text, $1, $2, $2, $3, $4, $5, $6, $7)`, [ids.person, at, ago(now, -24 * 30), name, kind, place, known]);
  await device('Another phone', 'phone', 'Chicago', ago(now, 0.8), false);
  await device('Laptop', 'laptop', 'Dallas', ago(now, 96), true);
  await fillWallet(db, kind, now);
  await db.query(`insert into support_threads (id, user_id, title, unread, made_at) values ($1, $2, 'Your Fizzle reward', true, $3)`, [sampleThread, ids.person, ago(now, 48)]);
  await db.query('insert into support_messages (thread, text, at) values ($1, $2, $3)', [sampleThread, 'I watched it all but only got $0.50.', ago(now, 48)]);
  await db.query('insert into support_messages (thread, staff, text, at) values ($1, $2, $3, $4)', [sampleThread, 'Maya', 'Fizzle is a 5-second ad with one reward, so $0.50 is all of it. Want a longer one?', ago(now, 1)]);
}

/** Takes away what a sample business did, and empties and closes its accounts. */
async function clearBusiness(db: Db, business: string, now: Date) {
  // People halfway through one of its ads keep what they've earned. The rest ends here.
  await stopAdsOf(db, business, now);
  await settleHeld(db, { business }, now);
  await db.query(`delete from ai_notes where key = 'learned:' || $1::text or key in (select k || c.id from campaigns c, unnest(array['said:', 'fit:', 'claims:']) k where c.business_id::text = $1::text)`, [business]);
  const campaigns = await db.query<{ id: string }>('select id from campaigns where business_id = $1', [business]);
  await closeAccounts(db, [`business:${business}:`, ...campaigns.map((c) => `campaign:${c.id}:`)], 'a sample business', now);
  const paid = 'select id from payments where business_id = $1';
  await db.query(`delete from practice_pay where ref in (${paid}) or ref in (select id from refunds where payment in (${paid})) or ref in (select charge from payments where business_id = $1)`, [business]);
  for (const table of ['refunds', 'questioned']) await db.query(`delete from ${table} where payment in (${paid})`, [business]);
  for (const table of ['payments', 'business_payers', 'campaigns', 'business_entries', 'business_records']) await db.query(`delete from ${table} where business_id = $1`, [business]);
}

/** SAMPLE videos, made for trying the app out. The words are what's on screen, because nobody speaks. */
const films = {
  light: { name: 'light-as-air.mp4', seconds: 20, said: [[0, 'Meet our lightest shoe.'], [5, 'It’s made from old bottles.'], [10, 'Eleven of them, in every pair.'], [15, 'Light as air, by Strido.']] },
  trail: { name: 'trail-2-final.mp4', seconds: 30, said: [[0, 'Rain on the trail?'], [6, 'Strido Trail 2 grips on wet rock.'], [13, 'The sole is made from old tires.'], [20, 'So nothing slows you down.'], [25, 'Strido Trail 2.']] },
} as const;

/** Copies one in as if the business had uploaded it. Without the file, the campaign plays a stand-in, as it did before. */
async function addFilm(db: Db, business: string, which: keyof typeof films, now: Date): Promise<Pick<Plan, 'file' | 'said'> | null> {
  const { name, seconds, said } = films[which];
  const bytes = await readFile(path.join(process.cwd(), 'samples', name)).catch(() => null);
  if (!bytes) return null;
  const [m] = await db.query<{ id: string }>(`insert into media (business_id, name, video, size, got, type, seconds, made_at, ready_at) values ($1, $2, true, $3, $3, 'video/mp4', $4, $5, $5) returning id`, [business, name, bytes.length, seconds, now]);
  await writePiece(m!.id, 0, bytes);
  return { file: { id: m!.id, name, video: true, seconds }, said: said.map(([at, text]) => ({ at, text })) };
}

/** SAMPLE: gives each deposit and refund in its past a payment behind it, so they can be sent back like any other. */
async function fillPayments(db: Db, business: string, b: Business) {
  for (const e of b.entries.filter((x) => x.kind === 'added' || x.kind === 'topped-up')) {
    const by = e.by ?? 'card';
    await db.query(`insert into payments (id, business_id, company, kind, paid_by, amount, state, theirs, charge, fee, made_at, paid_at, look_at) values ($1, $2, 'practice', $3, $4, $5, 'paid', $6, $6, $7, $8, $8, $8)`, [e.id, business, e.kind, by, e.amount, `in:${e.id}`, practiceFee(e.amount, by), e.at]);
    await db.query(`insert into practice_pay (id, kind, ref, amount, paid_by, state, fee, at) values ($1, 'in', $2, $3, $4, 'paid', $5, $6)`, [`in:${e.id}`, e.id, e.amount, by, practiceFee(e.amount, by), e.at]);
  }
  for (const e of b.entries.filter((x) => x.kind === 'refund')) {
    const [p] = await db.query<{ id: string }>('update payments set sent_back = sent_back + $3 where id = (select id from payments where business_id = $1 and paid_by = $2 and amount - sent_back >= $3 order by line desc limit 1) returning id', [business, e.by ?? 'card', -e.amount]);
    if (!p) continue;
    const state = e.coming ? 'coming' : 'done';
    await db.query('insert into refunds (id, payment, amount, state, theirs, made_at, look_at) values ($1, $2, $3, $4, $5, $6, $6)', [e.id, p.id, -e.amount, state, `back:${e.id}`, e.at]);
    await db.query(`insert into practice_pay (id, kind, ref, amount, paid_by, state, at, ends_at) values ($1, 'back', $2, $3, $4, $5, $6, $6::timestamptz + interval '7 days')`, [`back:${e.id}`, e.id, -e.amount, e.by ?? 'card', state, e.at]);
  }
}

/** Its past is made up, so the books start with one entry for where all its money is now. */
async function fillBusiness(db: Db, business: string, b: Business, now: Date) {
  // The oldest goes in first, because the newest is shown first.
  for (const c of [...b.campaigns].reverse()) await db.query('insert into campaigns (id, business_id, status, to_check, data, changed_at) values ($1, $2, $3, $4, $5::jsonb, $6)', [c.id, business, c.status, awaitingCheck(c), json(c), now]);
  for (const e of b.entries) await db.query('insert into business_entries (id, business_id, at, kind, amount, paid_by, campaign, coming) values ($1, $2, $3, $4, $5, $6, $7, $8)', [e.id, business, e.at, e.kind, e.amount, e.by ?? null, e.campaign ?? null, !!e.coming]);
  await fillPayments(db, business, b);
  await db.query('insert into business_records (business_id, data) values ($1, $2::jsonb)', [business, json(restOf(b))]);
  const sent = b.campaigns.filter((c) => !unsent(c));
  const moves = [
    { place: readyAt(business, b.company.name), amount: readyToSpend(b) },
    { place: goingBackAt(business, b.company.name), amount: whereMoneyIs(b).back },
    ...sent.flatMap((c) => [{ place: freeAt(c.id, c.plan.name), amount: freeIn(c) }, { place: heldAt(c.id, c.plan.name), amount: c.held.amount }]),
  ];
  await post(db, { key: `sample:${crypto.randomUUID()}`, at: now, name: `Set up ${b.company.name}, a sample business`, why: 'So the app can be tried with campaigns already running.', moves: [{ place: outside('samples', 'Sample money'), amount: -sum(moves.map((m) => m.amount)) }, ...moves] });
}

async function owner(db: Db, user: string, business: string, email: string, name: string, tag: string, now: Date) {
  await clearBusiness(db, business, now);
  await db.query('delete from businesses where id = $1', [business]);
  await db.query('delete from users where id = $1', [user]);
  await db.query('insert into users (id, made_at, sample) values ($1, $2, $3)', [user, now, tag]);
  await db.query(`insert into contacts (kind, value, user_id, confirmed_at) values ('email', $1, $2, $3) on conflict (kind, value) do update set user_id = excluded.user_id`, [email, user, now]);
  const b = tag === 'strido' ? strido(now) : null;
  await db.query('insert into businesses (id, made_at, joined_at, name, website, owner_name, owner_job, owner_email, website_checked, id_checked, passed_at, sample) values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $9, $3, $10)', [
    business,
    now,
    b?.checks.passed ?? null,
    b?.company.name ?? 'Your business',
    b?.company.website ?? '',
    b?.owner.name ?? '',
    b?.owner.job ?? '',
    email,
    b !== null,
    // A new business shows up in the admin center like any other, so it isn't marked as a sample.
    b ? tag : null,
  ]);
  await db.query(`insert into business_members (business_id, user_id, name, email, role, made_at, joined_at) values ($1, $2, $3, $4, 'owner', $5, $5)`, [business, user, name, email, now]);
  for (const [i, m] of (b?.team ?? []).entries())
    await db.query('insert into business_members (business_id, name, email, role, made_at, joined_at) values ($1, $2, $3, $4, $5, $6)', [business, m.name, m.email, m.role, new Date(now.getTime() + i), m.invited ? null : now]);
  if (!b) return;
  const film = await addFilm(db, business, 'light', now);
  await fillBusiness(db, business, film ? { ...b, campaigns: b.campaigns.map((c) => (c.id === 'light-as-air' ? { ...c, plan: { ...c.plan, ...film } } : c)) } : b, now);
}

const setStrido = (db: Db, now: Date) => owner(db, ids.maya, ids.strido, 'maya@strido.example', 'Maya', 'strido', now);

/** Makes sure there's a business's ad for the sample person to watch. If Strido is already here, nothing else about it changes. */
async function someAds(db: Db, now: Date) {
  const [there] = await db.query('select 1 from businesses where id = $1', [ids.strido]);
  if (!there) return setStrido(db, now);
  const [plain] = await db.query(`select 1 from campaigns where business_id = $1 and id = 'light-as-air' and data->'plan'->'file'->>'id' is null for update`, [ids.strido]);
  const film = plain && (await addFilm(db, ids.strido, 'light', now));
  if (film) await db.query(`update campaigns set data = jsonb_set(data, '{plan}', data->'plan' || $2::jsonb) where business_id = $1 and id = 'light-as-air'`, [ids.strido, json(film)]);
}

/** SAMPLE: the three writers, each with the last reward of the car ad set aside. */
async function fillAnswers(db: Db, now: Date) {
  for (const w of writers) {
    await clearMoney(db, w.id, now);
    await db.query('delete from users where id = $1', [w.id]);
    await db.query(`insert into users (id, made_at, sample) values ($1, $2, $3)`, [w.id, ago(now, 900), `writer-${w.name.toLowerCase()}`]);
    await db.query(`insert into contacts (kind, value, user_id, confirmed_at) values ('email', $1, $2, $3) on conflict (kind, value) do update set user_id = excluded.user_id`, [w.email, w.id, ago(now, 900)]);
    await db.query(`insert into profiles (user_id, name, birthday, country, settings, security, agreed_at, joined_at) values ($1, $2, '1990-01-01', 'United States', $3::jsonb, $4::jsonb, $5, $5)`, [w.id, w.name, json(samplePerson.settings), json(samplePerson.security), ago(now, 900)]);
    await sampleHeld(db, w.id, { words: w.words, why: w.why, ...('sure' in w && { sure: w.sure }) }, ago(now, w.ago));
  }
}

/** SAMPLE: puts one of the sample people back as they were, and says who to sign in. Only on this computer. */
export async function setSample(db: Db, body: Body, now: Date): Promise<{ user: string } | { staff: string }> {
  if (!isDemo()) throw new Refused(404, 'There’s nothing here.');
  const as = oneOf(body.as, sampleNames);
  if (as === 'person') {
    await person(db, body.wallet === undefined ? 'almost' : oneOf(body.wallet, ['almost', 'ready', 'gold'] as const), now);
    await someAds(db, now);
    return { user: ids.person };
  }
  if (as === 'strido' || as === 'new-business') {
    const one = as === 'strido';
    await (one ? setStrido(db, now) : owner(db, ids.newcomer, ids.fresh, 'new@business.example', 'You', as, now));
    if (one && body.draft === true) {
      const film = await addFilm(db, ids.strido, 'trail', now);
      // Whatever we know about the file is looked up again on the way in, so only what a page would send goes in.
      const plan = { ...examplePlan(now), ...(film && { file: { id: film.file!.id, name: film.file!.name, video: true }, said: film.said }) };
      await doBusiness(db, ids.maya, { name: 'newDraft', args: [crypto.randomUUID(), plan] }, now);
    }
    return { user: one ? ids.maya : ids.newcomer };
  }
  const [known] = await db.query('select 1 from staff where id = $1 and left_at is null', [as]);
  if (body.fresh === true || !known) {
    await sampleMorning(db, now);
    await fillAnswers(db, now);
  }
  return { staff: as };
}
