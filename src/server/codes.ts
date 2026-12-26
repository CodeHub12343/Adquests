import { randomUUID } from 'node:crypto';
import type { Db } from './db';
import { textCode, mustCarry } from './deliver';
import { isDemo } from './demo';
import { Refused, text } from './refused';
import { hashCode, newCode, same } from './secrets';

/** An email in lower case, or a phone number as digits with its country code. */
export type Address = { kind: 'phone' | 'email'; value: string };

export const minutesToUse = 10;
export const triesPerCode = 5;
export const secondsBetween = 30;
const perHour = 5;
const perDay = 10;
const perPlace = 60;
/** Someone showing the app around asks for far more codes than one person ever would. */
const slack = () => (isDemo() ? 20 : 1);

/** What demo mode shows on screen instead of sending. It's forgotten when the app stops. */
const unsent = globalThis as { paymenowCodes?: Map<string, string> };
const demoCodes = () => (unsent.paymenowCodes ??= new Map());

/** Codes only open the admin center. Everyone else has a password. */
export type Sent = { wait: number; /** Demo mode only. */ shown?: string };

/**
 * Sends a new code, and the one before it stops working. `phone` is where it goes, and null means
 * nobody who works here has this email, which looks exactly the same from outside.
 */
export async function sendCode(db: Db, email: string, phone: string | null, ip: string, now: Date): Promise<Sent> {
  const ago = (seconds: number) => new Date(now.getTime() - seconds * 1000);
  const demo = isDemo();
  if (!demo) mustCarry('phone');
  const made = await db.tx(async (t) => {
    // One at a time for each email, or two requests together could both slip under the limit.
    await t.query('select pg_advisory_xact_lock(hashtext($1))', [`staff:${email}`]);
    const recent = await t.query<{ made_at: Date; used_at: Date | null }>('select made_at, used_at from sign_in_codes where value = $1 and made_at > $2 order by made_at desc', [email, ago(86_400)]);
    // Once it's been used there's nothing to wait for, such as when they sign in on a second phone straight after.
    const last = recent[0]?.used_at ? undefined : recent[0]?.made_at;
    if (last && last > ago(secondsBetween)) return { wait: Math.ceil((last.getTime() + secondsBetween * 1000 - now.getTime()) / 1000) };
    if (recent.filter((r) => r.made_at > ago(3600)).length >= perHour * slack()) throw new Refused(429, 'That’s a lot of codes. Try again in an hour.');
    if (recent.length >= perDay * slack()) throw new Refused(429, 'That’s a lot of codes for one day. Try again tomorrow.');
    const [place] = await t.query<{ n: number }>('select count(*)::int as n from sign_in_codes where ip = $1 and made_at > $2', [ip, ago(3600)]);
    if (place!.n >= perPlace * slack()) throw new Refused(429, 'Too many codes have been asked for from here. Try again in an hour.');

    const id = randomUUID();
    const code = newCode();
    await t.query('update sign_in_codes set ends_at = $2 where value = $1 and used_at is null and ends_at > $2', [email, now]);
    await t.query(`insert into sign_in_codes (id, door, kind, value, hash, ip, made_at, ends_at) values ($1, 'staff', 'email', $2, $3, $4, $5, $6)`, [
      id,
      email,
      hashCode(id, code),
      ip,
      now,
      new Date(now.getTime() + minutesToUse * 60_000),
    ]);
    if (demo) phone ? demoCodes().set(email, code) : demoCodes().delete(email);
    // A failure here mustn't show, or it would give away who works for us.
    else if (phone) await textCode(phone, code, minutesToUse).catch(console.error);
    return { wait: secondsBetween };
  });
  const shown = demo ? demoCodes().get(email) : undefined;
  return shown ? { ...made, shown } : made;
}

/** A code works once, for ten minutes, and dies after five wrong tries. */
export async function useCode(db: Db, email: string, code: unknown, now: Date): Promise<'right' | 'wrong' | 'dead'> {
  const typed = text(code, 6);
  return db.tx(async (t) => {
    const [row] = await t.query<{ id: string; hash: string; tries: number }>(
      'select id, hash, tries from sign_in_codes where value = $1 and used_at is null and ends_at > $2 order by made_at desc limit 1 for update',
      [email, now],
    );
    if (!row || row.tries >= triesPerCode) return 'dead';
    if (!same(row.hash, hashCode(row.id, typed))) {
      await t.query('update sign_in_codes set tries = tries + 1 where id = $1', [row.id]);
      return row.tries + 1 >= triesPerCode ? 'dead' : 'wrong';
    }
    await t.query('update sign_in_codes set used_at = $2 where id = $1', [row.id, now]);
    if (isDemo()) demoCodes().delete(email);
    return 'right';
  });
}
