import type { Account } from '@/features/wallet/ledger';
import { formatMoney, type Cents } from '@/lib/money';
import type { Db } from '../db';
import { post } from '../ledger';
import { idPassed, lockProgress } from '../progress';
import { rulesToday } from '../records';
import { bankAt, leavingAt, sentPosting, walletAt } from '../wallets';
import { CompanySaid, payCompany, type Out, type PayCompany } from './company';
import { each, nextLook, nobody } from './incoming';

/**
 * Money to people. Each withdrawal is claimed before the payment company hears about it, and asked for by the same name
 * every time, so it can only be sent once whatever goes wrong in between.
 */

/** More than this in a day waits for one of our staff. */
export const mostInADay: Cents = 50_000;
const sharedBank = 'Someone else uses the same bank account';
const bigDay = `More than ${formatMoney(mostInADay)} in a day`;

type Row = { id: string; user_id: string; amount: number; kind: Account['kind']; last4: string; place: string | null; print: string | null; account: string | null; asked_at: Date; checked_at: Date | null; sending_at: Date | null; sent_at: Date | null; arrived_at: Date | null; turn: number; held: boolean; blocked_at: Date | null; ok_at: Date | null; paused: boolean; theirs: string | null; moved: string | null };
const rows = `select w.id, w.user_id, w.amount::float8 as amount, y.kind, y.last4, y.place, y.print, a.account, w.asked_at, w.checked_at, w.sending_at, w.sent_at, w.arrived_at, w.turn, w.held, w.blocked_at, w.ok_at, (u.payouts_paused or u.id_wanted_at is not null) as paused, w.theirs, w.moved
  from withdrawals w join payees y on y.id = w.payee join users u on u.id = w.user_id left join pay_accounts a on a.user_id = w.user_id and a.company = y.company where y.company = $1`;

const after = (from: Date, seconds: number) => new Date(from.getTime() + seconds * 1000);
const latest = (...all: (Date | null)[]) => new Date(Math.max(...all.map((d) => d?.getTime() ?? 0)));

/** Why one should wait for a person, or null when it can go. */
async function doubt(t: Db, w: Row, now: Date): Promise<string | null> {
  if (w.ok_at) return null;
  const [day] = await t.query<{ sum: number }>(`select coalesce(sum(amount), 0)::float8 as sum from withdrawals where user_id = $1 and id <> $2 and returned_at is null and sending_at > $3::timestamptz - interval '1 day'`, [w.user_id, w.id, now]);
  if (day!.sum + w.amount > mostInADay) return bigDay;
  if (w.print && (await t.query('select 1 from payees where print = $1 and user_id <> $2 limit 1', [w.print, w.user_id])).length) return sharedBank;
  return null;
}

/** Picks the ones that can go now, and marks them so nobody can stop them halfway. */
async function choose(db: Db, company: PayCompany, now: Date) {
  await db.tx(async (t) => {
    const waiting = await t.query<Row>(`${rows} and w.sending_at is null and w.sent_at is null and w.returned_at is null order by w.line limit 200 for update of w skip locked`, [company.name]);
    if (!waiting.length) return;
    const { off } = await rulesToday(t, now);
    for (const w of waiting) {
      if (off.payouts || w.held || w.paused) {
        await t.query('update withdrawals set blocked_at = $2 where id = $1', [w.id, now]);
        continue;
      }
      const checked = after(w.asked_at, Math.min(4, company.settles));
      if (!w.checked_at && checked <= now) await t.query('update withdrawals set checked_at = $2 where id = $1', [w.id, checked]);
      const due = latest(after(w.asked_at, company.settles), w.blocked_at);
      if (due > now) continue;
      const why = await doubt(t, w, now);
      if (why) await t.query('update withdrawals set held = true, why = $2, blocked_at = $3 where id = $1', [w.id, why, now]);
      else await t.query('update withdrawals set sending_at = $2, look_at = $2, why = null where id = $1', [w.id, company.acted ? due : now]);
    }
  });
}

/** Marks the ones that are due so only one copy of the app works on each, then reads them. */
async function claim(db: Db, company: PayCompany, now: Date, which: string, id?: string): Promise<Row[]> {
  const mine = await db.query<{ id: string }>(
    `update withdrawals set look_at = $2 where id in (select w.id from withdrawals w join payees y on y.id = w.payee where y.company = $1 and ${which} and ($3 or w.look_at is null or w.look_at <= $4) and ($5::uuid is null or w.id = $5::uuid) order by w.line limit 50 for update of w skip locked) returning id`,
    [company.name, after(now, 120), company.acted || !!id, now, id ?? null],
  );
  return mine.length ? db.query<Row>(`${rows} and w.id = any($2::uuid[]) order by w.line`, [company.name, mine.map((m) => m.id)]) : [];
}

async function comeBack(db: Db, w: Row, said: { at: Date; why: string; trail?: CompanySaid['trail'] }, sent: boolean) {
  await db.tx(async (t) => {
    // One that arrived can still be sent back by the bank for a few days.
    const [first] = await t.query('update withdrawals set returned_at = $2, arrived_at = null, why = $3, trouble = null, undone = $4, moved = coalesce(moved, $5) where id = $1 and returned_at is null returning id', [w.id, said.at, said.why, sent ? null : (said.trail?.undone ?? 'never left'), said.trail?.moved ?? null]);
    if (!first) return;
    const from = sent ? await bankAt(t, w.user_id) : await leavingAt(t, w.user_id);
    await post(t, { key: `back:${w.id}`, at: said.at, name: `${formatMoney(w.amount)} came back`, why: sent ? 'The bank said no, so it went back into the wallet.' : 'It couldn’t be sent, so it went back into the wallet.', moves: [{ place: from, amount: -w.amount }, { place: await walletAt(t, w.user_id), amount: w.amount }] });
  });
}

async function send(db: Db, company: PayCompany, w: Row, now: Date) {
  try {
    const { moved, id } = await company.startOut({ ref: w.id, turn: w.turn, amount: w.amount, to: w, account: w.account, place: w.place, at: w.sending_at! });
    await db.tx(async (t) => {
      const at = company.acted ? w.sending_at! : now;
      const [first] = await t.query('update withdrawals set sent_at = $2, theirs = $3, moved = $4, trouble = null, checked_at = coalesce(checked_at, $2) where id = $1 and sent_at is null returning id', [w.id, at, id, moved]);
      if (first) await post(t, await sentPosting(t, w, at));
    });
  } catch (e) {
    if (!(e instanceof CompanySaid)) throw e;
    if (e.kind === 'no') return comeBack(db, w, { at: now, why: e.message, trail: e.trail }, false);
    console.error(e);
    // Only when we're sure nothing moved can it be stopped again, or asked for by a new name.
    if (e.kind === 'short') await db.query('update withdrawals set sending_at = null, blocked_at = $2, turn = turn + 1, trouble = $3 where id = $1', [w.id, after(now, 600), 'There isn’t enough in our account at the payment company']);
    else await db.query('update withdrawals set look_at = $2, turn = turn + $3, trouble = $4 where id = $1', [w.id, nextLook(w.sending_at!, now), w.sending_at! < after(now, -3600) ? 1 : 0, 'The payment company isn’t answering, so we keep asking']);
  }
}

async function apply(db: Db, w: Row, said: Out, now: Date) {
  if (said.state === 'returned') return comeBack(db, w, said, true);
  if (said.state === 'arrived') await db.query('update withdrawals set arrived_at = $2 where id = $1 and arrived_at is null and returned_at is null', [w.id, said.at]);
  else await db.query('update withdrawals set look_at = $2 where id = $1', [w.id, nextLook(w.sent_at!, now)]);
}

/** Moves every withdrawal as far along as it can go. Nothing's sent while payouts are off, paused or held. */
export async function settleOut(db: Db, now: Date, company = payCompany(db, now)) {
  if (!company) return;
  await choose(db, company, now);
  await each(company, await claim(db, company, now, 'w.sending_at is not null and w.sent_at is null and w.returned_at is null'), (w) => send(db, company, w, now));
  await each(company, await claim(db, company, now, 'w.sent_at is not null and w.theirs is not null and w.arrived_at is null and w.returned_at is null'), (w) => lookAtOut(db, company, w, now));
  await each(company, await claim(db, company, now, 'w.returned_at is not null and w.moved is not null and w.undone is null'), async (w) => {
    try {
      await db.query('update withdrawals set undone = $2, trouble = null where id = $1', [w.id, (await company.undoOut({ ref: w.id, moved: w.moved!, amount: w.amount })).id]);
    } catch (e) {
      if (!(e instanceof CompanySaid)) throw e;
      console.error(e);
      await db.query('update withdrawals set look_at = $2, trouble = $3 where id = $1', [w.id, after(now, 3600), 'The bank sent it back, but it hasn’t reached our account yet']);
    }
  });
}

async function lookAtOut(db: Db, company: PayCompany, w: Row, now: Date) {
  try {
    await apply(db, w, await company.seeOut(w.theirs!, w.account), now);
  } catch (e) {
    if (!(e instanceof CompanySaid)) throw e;
    console.error(e);
    await db.query('update withdrawals set look_at = $2 where id = $1', [w.id, nextLook(w.sent_at!, now)]);
  }
}

/** They've told us something changed about one of these, even one we thought was finished. */
export async function hearAboutOut(db: Db, company: PayCompany, theirs: string, now: Date) {
  const [w] = await db.query<Row>(`${rows} and w.theirs = $2 and w.returned_at is null`, [company.name, theirs]);
  if (w) await lookAtOut(db, company, w, now);
}

/** Opens the company's page where someone gives their bank and shows who they are. We never see either. */
export async function payeePage(db: Db, userId: string, now: Date, back: string): Promise<{ url: string }> {
  const company = payCompany(db, now);
  if (!company) throw nobody();
  const find = async () => (await db.query<{ account: string }>('select account from pay_accounts where user_id = $1 and company = $2', [userId, company.name]))[0]?.account;
  let account = await find();
  if (!account) {
    const made = await company.openPayee({ ref: userId });
    await db.query('insert into pay_accounts (user_id, company, account) values ($1, $2, $3) on conflict (user_id, company) do nothing', [userId, company.name, made.account]);
    account = (await find())!;
  }
  return company.payeePage(account, back);
}

/** Copies down where someone can be paid, and whether their ID has passed. Coming back from the page proves neither. */
export async function lookAtPayee(db: Db, company: PayCompany, account: string, now: Date) {
  const { ready, places } = await company.seePayee(account);
  await db.tx(async (t) => {
    const [who] = await t.query<{ user_id: string }>('update pay_accounts set ready = $3, looked_at = $4 where account = $1 and company = $2 returning user_id', [account, company.name, ready, now]);
    if (!who) return;
    await lockProgress(t, who.user_id);
    for (const p of places)
      await t.query(`insert into payees (id, user_id, kind, last4, company, place, print) values (gen_random_uuid(), $1, $2, $3, $4, $5, $6) on conflict (user_id, place) where place is not null do update set last4 = excluded.last4, print = excluded.print, gone_at = null`, [who.user_id, p.kind, p.last4, company.name, p.id, p.print]);
    await t.query('update payees set gone_at = $4 where user_id = $1 and company = $2 and gone_at is null and place <> all($3::text[])', [who.user_id, company.name, places.map((p) => p.id), now]);
    if (ready) await idPassed(t, who.user_id);
  });
}

export async function lookAtMyPayee(db: Db, userId: string, now: Date) {
  const company = payCompany(db, now);
  if (!company || company.acted) return;
  const [mine] = await db.query<{ account: string }>('select account from pay_accounts where user_id = $1 and company = $2', [userId, company.name]);
  if (mine) await lookAtPayee(db, company, mine.account, now);
}
