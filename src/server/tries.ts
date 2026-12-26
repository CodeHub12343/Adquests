import type { Db } from './db';
import { isDemo } from './demo';
import { Refused } from './refused';
import { hashWho } from './secrets';

type What = 'password' | 'join' | 'link';

const minute = 60_000;
/**
 * `here` is one email from one place, `who` is one email from anywhere, and `place` is everything from one place.
 * Guessing from many places is slowed down too, but loosely, so a stranger can't easily lock someone out of their own account.
 */
const limits: Record<What, { here?: [number, number]; who: [number, number]; place: [number, number]; words: string }> = {
  password: { here: [10, 15 * minute], who: [100, 60 * minute], place: [100, 60 * minute], words: 'That’s a lot of tries. Wait 15 minutes, or set a new password.' },
  join: { who: [10, 60 * minute], place: [30, 60 * minute], words: 'That’s a lot of new accounts from here. Try again in an hour.' },
  link: { who: [4, 60 * minute], place: [30, 60 * minute], words: 'We’ve sent a few links already. Check your spam folder, or try again in an hour.' },
};

/** Counts this try before it's checked, so many at once can't slip through together. */
export async function countTry(db: Db, what: What, email: string, ip: string, now: Date) {
  const who = hashWho(email);
  const { here, who: anywhere, place, words } = limits[what];
  // Someone showing the app around tries far more things from one place than one person ever would.
  const slack = isDemo() ? 20 : 1;
  const allowed = await db.tx(async (t) => {
    await t.query('select pg_advisory_xact_lock(hashtext($1))', [`tries:${what}:${who}`]);
    const count = async (where: string, args: string[], [, time]: [number, number]) =>
      (await t.query<{ n: number }>(`select count(*)::int as n from sign_in_tries where what = $1 and at > $2 and ${where}`, [what, new Date(now.getTime() - time), ...args]))[0]!.n;
    if (here && (await count('who = $3 and ip = $4', [who, ip], here)) >= here[0]) return false;
    if ((await count('who = $3', [who], anywhere)) >= anywhere[0] * slack) return false;
    if ((await count('ip = $3', [ip], place)) >= place[0] * slack) return false;
    await t.query('insert into sign_in_tries (what, who, ip, at) values ($1, $2, $3, $4)', [what, who, ip, now]);
    return true;
  });
  if (!allowed) throw new Refused(429, words, 'slow');
}

/** Once they're in, their wrong tries from here are forgotten. */
export const forgetTries = (db: Db, email: string, ip?: string) =>
  db.query(`delete from sign_in_tries where what = 'password' and who = $1 ${ip === undefined ? '' : 'and ip = $2'}`, ip === undefined ? [hashWho(email)] : [hashWho(email), ip]);
