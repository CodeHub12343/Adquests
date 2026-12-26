import { ads, adsFor, type Ad } from '@/data/ads';
import type { Rank } from '@/data/ranks';
import type { HeldAnswer } from '@/features/admin/types';
import { doneLabel } from '@/features/ads/milestones';
import { interestsFor } from '@/features/ads/targeting';
import { find } from '@/features/business/actions';
import { setAside } from '@/features/business/money';
import * as results from '@/features/business/results';
import type { Business } from '@/features/business/types';
import { costEach, feeOn } from '@/features/pricing/bill';
import { longestPreview, wroteEnough } from '@/features/session/session';
import { formatMoney, sum, type Cents } from '@/lib/money';
import { rightAnswers } from './answers';
import { businessById } from './businesses';
import { freeAt, heldAt, openBooks, saveBusiness } from './campaigns';
import type { Mark } from './ai/marking';
import type { Db } from './db';
import { isDemo } from './demo';
import { guessInterest } from './interests';
import { balanceAt, ours, outside, post, type Place } from './ledger';
import { artOf, asksAt, onOffer, planStep, viewerOf, type Offer, type Step } from './offers';
import { lockProgress } from './progress';
import { rulesToday } from './records';
import { isId, Refused, text, type Body } from './refused';
import { walletAt } from './wallets';

export type Doubt = HeldAnswer['answers'][number];

type Session = {
  id: string;
  user_id: string;
  ad: string;
  steps: Step[];
  fee: number;
  done: number;
  first_try: boolean | null;
  started_at: Date;
  /** Only on an ad a business paid for. */
  offer: Offer | null;
  business_id: string | null;
  /** Seconds we've counted ourselves, and when we last heard from the player. */
  watched: number;
  beat_at: Date | null;
  /** How far into this step's questions they are, and whether they've already had a go at this one. */
  asked: number;
  tried: boolean;
  /** What they've written in this step that one of us has to read. */
  doubts: Doubt[];
};

const hour = 3_600_000;
/** Money set aside for someone who's gone quiet is let go after this. What they earned stays theirs. */
export const quietAfter = hour;
/** SAMPLE: each ad pays a person once a day. Twenty hours, so "tomorrow" works in any time zone. */
export const paysAgainAfter = 20 * hour;
/** How many ads someone can have half finished. Opening one more lets go of the oldest. */
const mostOpen = 3;

const adNamed = (id: string) => ads.find((a) => a.id === id);
const free = (ad: Ad): Place => ({ pot: 'campaigns', key: `ad:${ad.id}:free`, name: `${ad.brand}, ad money` });
const held = (ad: Ad): Place => ({ pot: 'campaigns', key: `ad:${ad.id}:held`, name: `${ad.brand}, promised to people` });

const rewards = (steps: readonly Step[]) => sum(steps.map((s) => s.reward));
/** What an advertiser still owes for the steps after `done`, with our fee. */
const stillHeld = ({ steps, fee, offer }: Pick<Session, 'steps' | 'fee' | 'offer'>, done: number) => (offer ? setAside(steps.slice(done).map((s) => s.reward), fee) : costEach(rewards(steps), fee) - costEach(rewards(steps.slice(0, done)), fee));

/** SAMPLE: pays one step of a made-up ad out of what was set aside for it. */
const paySample = async (db: Db, ad: Ad, p: { id: string; user: string; reward: Cents; fee: Cents; why: string }, now: Date) =>
  post(db, {
    key: `reward:${p.id}`,
    at: now,
    name: `${formatMoney(p.reward)} earned on ${ad.brand}`,
    why: p.why,
    moves: [{ place: held(ad), amount: -(p.reward + p.fee) }, { place: await walletAt(db, p.user), amount: p.reward }, { place: ours, amount: p.fee }],
  });

/** Changes a business's records because of something a person did. The business is locked until we're finished. */
async function withBusiness(db: Db, id: string, now: Date, change: (b: Business) => Promise<Business> | Business) {
  const access = await businessById(db, id);
  if (!access) return;
  const b = await openBooks(db, access, now);
  await saveBusiness(db, id, b, await change(b), now);
}

/** SAMPLE: made-up advertisers put more in when their ad runs low. A hosted copy has none, so it only shows ads someone has paid for. */
const sampleBudget: Cents = 100_000;
async function topUpSample(db: Db, ad: Ad, need: Cents, now: Date) {
  if (!isDemo() || (await balanceAt(db, free(ad).key)) >= need) return;
  await post(db, { key: `sample-budget:${crypto.randomUUID()}`, at: now, name: `${ad.buyer} added ${formatMoney(sampleBudget)}`, why: `Sample money for the ${ad.brand} ad.`, moves: [{ place: outside('samples', 'Sample money'), amount: -sampleBudget }, { place: free(ad), amount: sampleBudget }] });
}

/** Ads that can't pay anyone right now, so nobody is offered them. */
export async function dryAds(db: Db, rank: Rank, now: Date): Promise<string[]> {
  if (isDemo()) return [];
  const { terms } = await rulesToday(db, now);
  const rows = await db.query<{ key: string; balance: string }>(`select key, balance::text as balance from money_accounts where closed_at is null and starts_with(key, 'ad:')`);
  return adsFor(rank).filter((ad) => Number(rows.find((r) => r.key === free(ad).key)?.balance ?? 0) < costEach(rewards(ad.milestones), terms.fee)).map((ad) => ad.id);
}

export const paidToday = async (db: Db, userId: string, now: Date) =>
  (await db.query<{ ad: string }>('select distinct ad from ad_sessions where user_id = $1 and ended_at is not null and seen_at > $2 and done > 0', [userId, new Date(now.getTime() - paysAgainAfter)])).map((r) => r.ad);

/** Ends a session and gives the advertiser back whatever wasn't earned. */
async function finish(db: Db, s: Session, now: Date) {
  await db.query('update ad_sessions set ended_at = $2 where id = $1', [s.id, now]);
  if (s.offer) return letGo(db, s, now);
  const ad = adNamed(s.ad);
  const back = stillHeld(s, s.done);
  if (ad && back > 0) await post(db, { key: `release:${s.id}`, at: now, name: `Let go of ${formatMoney(back)}`, why: `Someone stopped the ${ad.brand} ad early, so the rest goes back to the ad.`, moves: [{ place: held(ad), amount: -back }, { place: free(ad), amount: back }] });
}

/** The same for a business's own campaign. What's left goes back to it, or to their wallet if the campaign is over. */
const letGo = (db: Db, s: Session, now: Date) =>
  withBusiness(db, s.business_id!, now, async (b) => {
    const c = find(b, s.ad);
    if (!c) return b;
    const back = stillHeld(s, s.done);
    const { name } = c.plan;
    if (back > 0) await post(db, { key: `release:${s.id}`, at: now, name: `Let go of ${formatMoney(back)}`, why: `Someone stopped the ${name} ad early, so the rest goes back to the campaign.`, moves: [{ place: heldAt(c.id, name), amount: -back }, { place: freeAt(c.id, name), amount: back }] });
    return results.leave(b, c.id, back, now);
  });

const columns = 'id, user_id, ad, steps, fee, done, first_try, started_at, offer, business_id, watched, beat_at, asked, tried, doubts';

export async function releaseStale(db: Db, now: Date) {
  const old = await db.query<Session>(`select ${columns} from ad_sessions where ended_at is null and seen_at < $1 order by business_id nulls first, id limit 50 for update skip locked`, [new Date(now.getTime() - quietAfter)]);
  for (const s of old) await finish(db, s, now);
}

export type Started = { id: string; done: number; steps: Step[]; /** Where to carry on from, on a business's ad. */ watched: number; asked: number };
const begun = ({ id, done, steps, watched, asked }: Session): Started => ({ id, done, steps, watched, asked });

/** Starts an ad a business has paid for. Whether they can have it is worked out here again, with the business locked. */
async function startOffer(db: Db, userId: string, rank: Rank, campaign: string, now: Date): Promise<Started> {
  const gone = () => new Refused(404, 'That ad isn’t here any more.', 'gone');
  const v = await viewerOf(db, userId, now);
  const [owner] = await db.query<{ business_id: string }>('select business_id from campaigns where id = $1', [campaign]);
  if (!v || v.paused || !owner) throw gone();
  const id = crypto.randomUUID();
  let made: Started | null = null;
  await withBusiness(db, owner.business_id, now, async (b) => {
    const [found] = await onOffer(db, userId, rank, v, now, campaign);
    if (!found) throw gone();
    const { offer, steps, campaign: c } = found;
    const amount = setAside(steps.map((s) => s.reward), c.fee);
    await db.query('insert into ad_sessions (id, user_id, ad, steps, fee, started_at, seen_at, beat_at, offer, business_id) values ($1, $2, $3, $4::jsonb, $5, $6, $6, $6, $7::jsonb, $8)', [id, userId, c.id, JSON.stringify(steps), c.fee, now, JSON.stringify(offer), owner.business_id]);
    const { name } = c.plan;
    await post(db, { key: `hold:${id}`, at: now, name: `Set aside ${formatMoney(amount)}`, why: `Someone started the ${name} ad. This is what it can pay them, with our fee.`, moves: [{ place: freeAt(c.id, name), amount: -amount }, { place: heldAt(c.id, name), amount }] });
    made = { id, done: 0, steps, watched: 0, asked: 0 };
    return results.begin(b, c.id, amount);
  });
  return made ?? Promise.reject(gone());
}

/** Sets the whole reward aside before the first second plays, so nobody is promised money that isn't there. */
export async function startAd(db: Db, userId: string, body: Body, now: Date): Promise<Started> {
  const { terms, off } = await rulesToday(db, now);
  const { rank } = await lockProgress(db, userId);
  await releaseStale(db, now);
  const name = text(body.ad, 80);
  const open = await db.query<Session>(`select ${columns} from ad_sessions where user_id = $1 and ended_at is null order by started_at for update`, [userId]);
  const mine = open.find((s) => s.ad === name);
  if (mine) {
    // Time away doesn't count as watching. A stand-in starts again from the beginning, so its clock does too.
    await db.query('update ad_sessions set seen_at = $2, beat_at = $2, started_at = case when done = 0 then $2 else started_at end where id = $1', [mine.id, now]);
    return begun(mine);
  }
  const ad = adsFor(rank).find((a) => a.id === name);
  if (off.ads) throw new Refused(409, 'New ads are stopped for a little while. What you’ve earned is safe.', 'off');
  if (ad && (await paidToday(db, userId, now)).includes(ad.id)) throw new Refused(409, 'You’ve done this one today. It’s back tomorrow.', 'today');
  for (const s of open.slice(0, Math.max(0, open.length - mostOpen + 1))) await finish(db, s, now);
  if (!ad) return startOffer(db, userId, rank, name, now);

  const steps = ad.milestones.map(({ id, kind, reward }): Step => ({ id, kind, reward }));
  const cost = costEach(rewards(steps), terms.fee);
  await topUpSample(db, ad, cost, now);
  const id = crypto.randomUUID();
  await db.query('insert into ad_sessions (id, user_id, ad, steps, fee, started_at, seen_at) values ($1, $2, $3, $4::jsonb, $5, $6, $6)', [id, userId, ad.id, JSON.stringify(steps), terms.fee, now]);
  try {
    await post(db, { key: `hold:${id}`, at: now, name: `Set aside ${formatMoney(cost)}`, why: `Someone started the ${ad.brand} ad. This is what it can pay them, with our fee.`, moves: [{ place: free(ad), amount: -cost }, { place: held(ad), amount: cost }] });
  } catch (e) {
    if (e instanceof Refused) throw new Refused(409, 'This ad has just run out of money. Try another one.', 'dry');
    throw e;
  }
  return { id, done: 0, steps, watched: 0, asked: 0 };
}

const over = () => new Refused(410, 'This ad has ended. What you earned is in your wallet.', 'over');

export type Landed = { landed: true; done: number; /** One of us reads what they wrote before this one is paid. */ held?: true } | { landed: false; /** Right so far, and this is the next question in the same step. */ asked?: number; /** The ad hasn't really finished yet. Ask again in a moment. */ early?: true; /** What they wrote doesn't answer the question. They get another go. */ again?: true };

/** Check-ins come every few seconds. A gap longer than this only counts for this much. */
const longestGap = 12;
/** Clocks and connections aren't perfect, so nearly all of it is enough. */
const enough = 0.95;

/**
 * How much of a real ad they've seen, by our own clock. The player says where it's got to, and that only counts for as
 * much time as has really passed. Two ads at once can't both count the same seconds.
 */
async function hear(db: Db, s: Session, at: number, now: Date): Promise<number> {
  const passed = Math.max(0, (now.getTime() - (s.beat_at ?? s.started_at).getTime()) / 1000);
  const watched = s.watched + Math.max(0, Math.min(at - s.watched, passed, longestGap));
  await db.query('update ad_sessions set watched = $2, beat_at = $3, seen_at = $3 where id = $1', [s.id, watched, now]);
  await db.query('update ad_sessions set beat_at = $3 where user_id = $1 and id <> $2 and ended_at is null and offer is not null', [s.user_id, s.id, now]);
  return watched;
}

const theirs = async (db: Db, userId: string, id: unknown) =>
  isId(id) ? (await db.query<Session & { ended_at: Date | null }>(`select ${columns}, ended_at from ad_sessions where id = $1 and user_id = $2 for update`, [id, userId]))[0] : undefined;

/** A check-in from the player while a business's ad is on. */
export async function keepWatching(db: Db, userId: string, body: Body, now: Date) {
  const s = await theirs(db, userId, body.id);
  if (!s || s.ended_at) throw over();
  if (!s.offer || s.done > 0) return;
  if (typeof body.at !== 'number' || !(body.at >= 0)) throw new Refused(400, 'We couldn’t read that.');
  await hear(db, s, Math.min(body.at, s.offer.length), now);
}

const fact = 'fact';
const readStars = (value: unknown): number => {
  if (!Number.isInteger(value) || (value as number) < 1 || (value as number) > 5) throw new Refused(400, 'Tap a star first. Any score pays the same.');
  return value as number;
};
const readWords = (value: unknown): string => {
  const words = text(value, 2000);
  if (!wroteEnough(words)) throw new Refused(400, 'Add a few more words and it counts.');
  return words;
};

/**
 * What to do about something they wrote. Nobody has read it when there's no mark, so a person will. A first answer that
 * isn't one gets another go, and a second goes to a person too, because the computer doesn't get the last word.
 */
function doubtAbout(s: Session, step: Step, words: string, question: string, mark: Mark | null): Doubt | 'again' | null {
  if (!mark) return { question, words, why: 'none' };
  // They sent something else while this was being read.
  if (mark.session !== s.id || mark.step !== step.id || mark.asked !== s.asked || mark.words !== words) throw new Refused(409, 'That changed while we were reading it. Send it again.');
  if (mark.verdict === 'unsure') return { question, words, why: mark.why, ...(mark.sure !== undefined && { sure: mark.sure }) };
  if (mark.verdict === 'yes') return null;
  return s.tried ? { question, words, why: 'no' } : 'again';
}

type Holding = { step: Step; promised: Cents; name: string; doubts: Doubt[]; about?: object };

/** Leaves a reward where it's been set aside, and puts what they wrote in front of our staff. */
async function holdFor(db: Db, s: Pick<Session, 'id' | 'user_id' | 'ad' | 'business_id'>, { step, promised, name, doubts, about }: Holding, now: Date) {
  const id = `${s.id}:${step.id}`;
  await db.query('insert into rewards (id, user_id, amount, at, ad, step, about, checking) values ($1, $2, $3, $4, $5, $6, $7::jsonb, true)', [id, s.user_id, step.reward, now, s.ad, step.id, about ? JSON.stringify(about) : null]);
  await db.query('insert into held_answers (id, user_id, ad, business_id, name, answers, reward, promised, at) values ($1, $2, $3, $4, $5, $6::jsonb, $7, $8, $9)', [id, s.user_id, s.ad, s.business_id, name, JSON.stringify(doubts), step.reward, promised, now]);
}

const rewardWhy = (step: Pick<Step, 'kind'>) => `${doneLabel(step)}. We checked it before paying.`;
type Paying = { id: string; user: string; campaign: string; brand: string; step: Pick<Step, 'kind' | 'reward'>; promised: Cents; why: string };

/** Pays one step of a business's ad out of what was set aside for it. */
async function payFrom(db: Db, b: Business, p: Paying, now: Date): Promise<Business> {
  const c = find(b, p.campaign)!;
  const { name } = c.plan;
  const { reward, kind } = p.step;
  const fee = results.nextFee(c, reward);
  await post(db, {
    key: `reward:${p.id}`,
    at: now,
    name: `${formatMoney(reward)} earned on ${p.brand}`,
    why: p.why,
    moves: [{ place: heldAt(c.id, name), amount: -p.promised }, { place: await walletAt(db, p.user), amount: reward }, { place: ours, amount: fee }, { place: freeAt(c.id, name), amount: p.promised - reward - fee }],
  });
  return results.earn(b, c.id, planStep[kind], reward, p.promised, now);
}

/** One step of a business's own ad. Each answer goes into its results, and the last one in a step pays. */
async function finishOffer(db: Db, s: Session, offer: Offer, at: number, value: unknown, now: Date, mark: Mark | null): Promise<Landed> {
  const step = s.steps[at]!;
  const questions = asksAt(offer, step.kind);
  const q = questions[s.asked];

  if (step.kind === 'watch') {
    const seen = offer.media ? await hear(db, s, offer.length, now) : (now.getTime() - s.started_at.getTime()) / 1000;
    if (seen < (offer.media ? offer.length * enough : Math.min(offer.length, longestPreview) * 0.9)) return { landed: false, early: true };
  }
  if (step.kind === 'question' && (!q || typeof value !== 'string' || !q.answers.includes(value))) throw new Refused(400, 'Pick one of the answers.');
  const stars = step.kind === 'rate' ? readStars(value) : 0;
  const words = step.kind === 'more' ? readWords(value) : '';
  const doubt = step.kind === 'more' && q ? doubtAbout(s, step, words, q.text, mark) : null;
  if (doubt === 'again') {
    await db.query('update ad_sessions set tried = true where id = $1', [s.id]);
    return { landed: false, again: true };
  }
  const doubts = doubt ? [...s.doubts, doubt] : s.doubts;

  const picked = value as string;
  const right = q?.kind !== fact || picked === q.answers[q.right];
  const next = s.asked + 1;
  const more = right && next < questions.length;
  const firstTry = right && !s.tried ? s.first_try : q?.kind === fact ? false : s.first_try;
  const lastOf = step.kind === 'question' && right && !more;
  const v = step.kind === 'watch' ? await viewerOf(db, s.user_id, now) : null;

  await db.query('update ad_sessions set asked = $2, tried = $3, first_try = $4, stars = coalesce(stars, $5), words = coalesce(words, $6), doubts = $7::jsonb where id = $1', [
    s.id,
    right ? (more ? next : 0) : s.asked,
    !right,
    lastOf ? (firstTry ?? true) : firstTry,
    stars || null,
    words || null,
    JSON.stringify(doubts),
  ]);

  await withBusiness(db, s.business_id!, now, async (b) => {
    const c = find(b, s.ad);
    if (!c) throw over();
    let after = b;
    if (step.kind === 'question' && !s.tried) after = results.answered(after, c.id, q!, picked);
    if (step.kind === 'rate' && q) after = results.rated(after, c.id, q.text, stars, s.asked === 0);
    // The business reads it once we know it's a real answer.
    if (step.kind === 'more' && q && !doubt) after = results.wrote(after, c.id, q.text, words);
    if (!right || more) return after;

    if (lastOf && firstTry !== false && questions.some((x) => x.kind === fact)) after = results.allRight(after, c.id);
    if (v) after = results.whoWatched(after, c.id, v.age);
    const promised = setAside([step.reward], s.fee);
    const about = { brand: offer.brand, art: artOf(offer), kinds: s.steps.map((x) => x.kind) };
    if (doubts.length) {
      await holdFor(db, s, { step, promised, name: offer.brand, doubts, about }, now);
      return after;
    }
    await db.query('insert into rewards (id, user_id, amount, at, ad, step, about) values ($1, $2, $3, $4, $5, $6, $7::jsonb)', [`${s.id}:${step.id}`, s.user_id, step.reward, now, s.ad, step.id, JSON.stringify(about)]);
    return payFrom(db, after, { id: `${s.id}:${step.id}`, user: s.user_id, campaign: c.id, brand: offer.brand, step, promised, why: rewardWhy(step) }, now);
  });
  if (!right) return { landed: false };
  if (more) return { landed: false, asked: next };
  if (stars) await guessInterest(db, s.user_id, { id: s.ad, brand: offer.brand, topic: offer.audience.likes.flatMap((l) => interestsFor[l])[0] ?? null, stars }, now);
  const done = at + 1;
  await db.query('update ad_sessions set done = $2 where id = $1', [s.id, done]);
  if (done === s.steps.length) await finish(db, { ...s, done }, now);
  return { landed: true, done, ...(doubts.length > 0 && { held: true }) };
}

/** Checks one step and pays for it, both at once. Asking twice pays once. `mark` is what was made of something they wrote. */
export async function finishStep(db: Db, userId: string, body: Body, now: Date, mark: Mark | null = null): Promise<Landed> {
  const s = await theirs(db, userId, body.id);
  if (!s) throw over();
  const at = s.steps.findIndex((x) => x.id === body.step);
  if (at >= 0 && at < s.done) {
    const [held] = await db.query('select 1 from held_answers where id = $1 and verdict is null', [`${s.id}:${s.steps[at]!.id}`]);
    return { landed: true, done: s.done, ...(held && { held: true }) };
  }
  const ad = adNamed(s.ad);
  if (s.ended_at || !(ad || s.offer)) throw over();
  const step = s.steps[at];
  if (!step || at !== s.done) throw new Refused(409, 'That step isn’t open yet.');
  await db.query('update ad_sessions set seen_at = $2 where id = $1', [s.id, now]);
  if (s.offer) return finishOffer(db, s, s.offer, at, body.value, now, mark);
  if (!ad) throw over();

  if (step.kind === 'watch') {
    // Our own clock, not the browser's. A little less than the full time, because messages take a moment to arrive.
    const need = Math.min(ad.seconds, longestPreview) * 900;
    if (now.getTime() - s.started_at.getTime() < need) throw new Refused(409, 'The ad hasn’t finished yet.', 'early');
  }
  if (step.kind === 'question') {
    const right = body.value === rightAnswers[ad.id];
    if (s.first_try === null) await db.query('update ad_sessions set first_try = $2 where id = $1', [s.id, right]);
    if (!right) return { landed: false };
  }
  if (step.kind === 'rate') {
    const stars = readStars(body.value);
    await db.query('update ad_sessions set stars = $2 where id = $1', [s.id, stars]);
    await guessInterest(db, userId, { id: ad.id, brand: ad.brand, topic: ad.topic, stars }, now);
  }
  let doubt: Doubt | null = null;
  if (step.kind === 'more') {
    const words = readWords(body.value);
    const found = doubtAbout(s, step, words, ad.morePrompt ?? '', mark);
    await db.query('update ad_sessions set words = $2, tried = $3 where id = $1', [s.id, words, found === 'again']);
    if (found === 'again') return { landed: false, again: true };
    doubt = found;
  }

  const before = rewards(s.steps.slice(0, at));
  // The difference between two totals, so the fees for every step always add up to the fee for the whole ad.
  const fee = feeOn(before + step.reward, s.fee) - feeOn(before, s.fee);
  if (doubt) await holdFor(db, s, { step, promised: step.reward + fee, name: ad.brand, doubts: [doubt] }, now);
  else {
    await paySample(db, ad, { id: `${s.id}:${step.id}`, user: userId, reward: step.reward, fee, why: rewardWhy(step) }, now);
    await db.query('insert into rewards (id, user_id, amount, at, ad, step) values ($1, $2, $3, $4, $5, $6)', [`${s.id}:${step.id}`, userId, step.reward, now, ad.id, step.id]);
  }
  const done = at + 1;
  await db.query('update ad_sessions set done = $2 where id = $1', [s.id, done]);
  if (done === s.steps.length) await finish(db, { ...s, done }, now);
  return { landed: true, done, ...(doubt && { held: true }) };
}

type HeldRow = { id: string; user_id: string; ad: string; business_id: string | null; name: string; answers: Doubt[]; reward: number; promised: number };
const heldColumns = 'id, user_id, ad, business_id, name, answers, reward::float8 as reward, promised::float8 as promised';

/** One of us has read what someone wrote. Yes pays them as if it had never waited. No gives the money back to the ad. */
export async function decideAnswer(db: Db, id: string, verdict: 'yes' | 'no', by: { who: string; why: string }, now: Date): Promise<boolean> {
  const [h] = await db.query<HeldRow>(`select ${heldColumns} from held_answers where id = $1 and verdict is null for update`, [id]);
  if (!h) return false;
  await db.query('update held_answers set verdict = $2, decided_by = $3, decided_at = $4, why = $5 where id = $1', [id, verdict, by.who, now, by.why || null]);
  if (verdict === 'yes') await db.query('update rewards set checking = false, at = $2 where id = $1', [id, now]);
  else await db.query('delete from rewards where id = $1 and checking', [id]);
  const why = 'One of us read what they wrote, and it’s a real answer.';
  const ad = h.business_id ? undefined : adNamed(h.ad);
  if (ad && verdict === 'yes') await paySample(db, ad, { id, user: h.user_id, reward: h.reward, fee: h.promised - h.reward, why }, now);
  else if (ad) await post(db, { key: `release:${id}`, at: now, name: `Let go of ${formatMoney(h.promised)}`, why: `One of us read an answer to the ${ad.brand} ad and said no, so its money goes back to the ad.`, moves: [{ place: held(ad), amount: -h.promised }, { place: free(ad), amount: h.promised }] });
  if (!h.business_id) return true;
  await withBusiness(db, h.business_id, now, async (b) => {
    const c = find(b, h.ad);
    if (!c) return b;
    if (verdict === 'yes') {
      const paid = await payFrom(db, b, { id, user: h.user_id, campaign: c.id, brand: h.name, step: { kind: 'more', reward: h.reward }, promised: h.promised, why }, now);
      // Money for a campaign that has ended was waiting on this. Anything the fee didn't need goes home now.
      return results.leave(h.answers.reduce((after, a) => results.wrote(after, c.id, a.question, a.words), paid), c.id, 0, now, 0);
    }
    const { name } = c.plan;
    await post(db, { key: `release:${id}`, at: now, name: `Let go of ${formatMoney(h.promised)}`, why: `One of us read an answer to the ${name} ad and said no, so its money goes back to the campaign.`, moves: [{ place: heldAt(c.id, name), amount: -h.promised }, { place: freeAt(c.id, name), amount: h.promised }] });
    return results.leave(b, c.id, h.promised, now, 0);
  });
  return true;
}

/** SAMPLE: something written about the car ad, waiting to be read, with its reward set aside like a real one. */
export async function sampleHeld(db: Db, userId: string, doubt: Omit<Doubt, 'question'>, at: Date) {
  const ad = adNamed('orsa-one')!;
  const step = ad.milestones.at(-1)!;
  const { terms } = await rulesToday(db, at);
  const promised = costEach(step.reward, terms.fee);
  const id = crypto.randomUUID();
  await topUpSample(db, ad, promised, at);
  await post(db, { key: `hold:${id}`, at, name: `Set aside ${formatMoney(promised)}`, why: `Someone started the ${ad.brand} ad. This is what it can pay them, with our fee.`, moves: [{ place: free(ad), amount: -promised }, { place: held(ad), amount: promised }] });
  await holdFor(db, { id, user_id: userId, ad: ad.id, business_id: null }, { step, promised, name: ad.brand, doubts: [{ question: ad.morePrompt!, ...doubt }] }, at);
}

/** SAMPLE: settles whatever is waiting before a sample person or business starts again, so no money is left behind. */
export async function settleHeld(db: Db, whose: { user: string } | { business: string }, now: Date) {
  const rows = 'user' in whose ? await db.query<{ id: string }>('select id from held_answers where user_id = $1 and verdict is null order by id', [whose.user]) : await db.query<{ id: string }>('select id from held_answers where business_id = $1 and verdict is null order by id', [whose.business]);
  for (const { id } of rows) await decideAnswer(db, id, 'user' in whose ? 'no' : 'yes', { who: 'sample', why: '' }, now);
}

/** They said no to a business's ad. It never comes back, and anything they've earned on it stays theirs. */
export async function dislikeAd(db: Db, userId: string, body: Body, now: Date) {
  const ad = text(body.ad, 80, undefined, 1);
  if (!(await db.query('select 1 from campaigns where id = $1', [ad])).length) return;
  await db.query('insert into ad_dislikes (user_id, ad, at) values ($1, $2, $3) on conflict do nothing', [userId, ad, now]);
}

/** Stops everything they have open, such as when they close their account. */
export async function stopEveryAd(db: Db, userId: string, now: Date) {
  for (const s of await db.query<Session>(`select ${columns} from ad_sessions where user_id = $1 and ended_at is null order by id for update`, [userId])) await finish(db, s, now);
}

/** SAMPLE: ends every open session on a business's ads, before the business starts again. */
export async function stopAdsOf(db: Db, business: string, now: Date) {
  for (const s of await db.query<Session>(`select ${columns} from ad_sessions where business_id = $1 and ended_at is null order by id for update`, [business])) await finish(db, s, now);
}

/** "Pay me now." Everything earned is already in the wallet, so this only stops the ad. */
export async function stopAd(db: Db, userId: string, body: Body, now: Date) {
  if (!isId(body.id)) return;
  const [s] = await db.query<Session>(`select ${columns} from ad_sessions where id = $1 and user_id = $2 and ended_at is null for update`, [body.id, userId]);
  if (s) await finish(db, s, now);
}
