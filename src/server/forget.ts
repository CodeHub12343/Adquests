import { daysToReturn } from '@/features/account/closing';
import type { Db } from './db';
import { isDemo } from './demo';

const gone = 'Someone who left';

/**
 * Deletes what we know about people who closed their account and didn't come back in time. The payment records stay,
 * because the law makes us keep them, but nothing in them says who it was.
 *
 * Anyone with money still in their wallet, on its way, or being checked is left alone until that's settled.
 */
export async function forgetClosed(db: Db, now: Date): Promise<number> {
  const due = await db.query<{ id: string }>(
    `select u.id from users u where u.closed_at < $1::timestamptz - make_interval(days => $2) and u.forgotten_at is null and u.sample is null
       and not exists (select 1 from money_accounts a where a.key in ('person:' || u.id || ':wallet', 'person:' || u.id || ':leaving') and a.closed_at is null and a.balance <> 0)
       and not exists (select 1 from held_answers h where h.user_id = u.id and h.verdict is null)
       and not exists (select 1 from ad_sessions s where s.user_id = u.id and s.ended_at is null)
     order by u.closed_at limit 50`,
    [now, daysToReturn],
  );
  for (const { id } of due) await db.tx((t) => forget(t, id, now));
  return due.length;
}

async function forget(db: Db, id: string, now: Date) {
  // They could have come back a moment ago.
  const [still] = await db.query('select 1 from users where id = $1 and closed_at is not null and forgotten_at is null for update', [id]);
  if (!still) return;
  await db.query(`delete from ai_notes where key in (select 'reply:' || id from support_threads where user_id = $1)`, [id]);
  for (const table of ['interests', 'interest_guesses', 'ad_dislikes', 'account_events', 'device_marks', 'support_threads', 'held_answers', 'profiles']) await db.query(`delete from ${table} where user_id = $1`, [id]);
  await db.query('update ad_sessions set words = null, stars = null, doubts = $2::jsonb where user_id = $1', [id, '[]']);
  await db.query('update standings set skills = $2::jsonb, friends = $2::jsonb where user_id = $1', [id, '[]']);
  // The fingerprint of a bank account isn't a payment record. The last four digits on each withdrawal are.
  await db.query('update payees set print = null, gone_at = coalesce(gone_at, $2) where user_id = $1', [id, now]);
  await db.query(`update money_accounts set name = $2 where starts_with(key, 'person:' || $1 || ':')`, [id, gone]);
  // Someone on a business's team still signs in for that, so only their own side goes.
  const [works] = await db.query('select 1 from business_members where user_id = $1', [id]);
  if (works) return db.query('update users set closed_at = null, paused_why = null where id = $1', [id]);
  await db.query('delete from sessions where user_id = $1', [id]);
  for (const table of ['passwords', 'email_links']) await db.query(`delete from ${table} where user_id = $1`, [id]);
  await db.query('delete from waiting_countries w using contacts k where k.user_id = $1 and w.kind = k.kind and w.value = k.value', [id]);
  await db.query('delete from contacts where user_id = $1', [id]);
  await db.query('update users set forgotten_at = $2, paused_why = null where id = $1', [id, now]);
}

const kept = globalThis as { forgetRounds?: { last: number; busy: boolean } };

/** Once an hour while someone is using the app. */
export async function forgetRounds(db: Db, now = new Date()) {
  const state = (kept.forgetRounds ??= { last: 0, busy: false });
  if (state.busy || now.getTime() - state.last < (isDemo() ? 60_000 : 3_600_000)) return;
  state.busy = true;
  try {
    await forgetClosed(db, now).catch(console.error);
  } finally {
    state.busy = false;
    state.last = Date.now();
  }
}
