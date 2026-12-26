import { contactProblem } from '@/features/account/contact';
import { brand } from '@/lib/brand';
import type { Db } from './db';
import { mustCarry, sendLetter, siteLink } from './deliver';
import { isDemo } from './demo';
import { hashPassword, isPassword, readNew, readTyped } from './passwords';
import { note } from './people';
import { Refused, text, type Body } from './refused';
import { hashToken, newToken } from './secrets';
import type { Session } from './sessions';
import { countTry, forgetTries } from './tries';

export function readEmail(value: unknown): string {
  const email = text(value, 120, 'That email doesn’t look right.').toLowerCase();
  const problem = contactProblem({ kind: 'email', value: email });
  if (problem) throw new Refused(400, problem, 'email');
  return email;
}

type Known = { user_id: string; hash: string | null; empty: boolean };

/** `empty` is a sign-up someone started and left: nobody's name, money or team is on it, and the email was never confirmed. */
const known = async (db: Db, email: string) =>
  (
    await db.query<Known>(
      `select c.user_id, w.hash, c.confirmed_at is null and not exists (select 1 from profiles where user_id = c.user_id) and not exists (select 1 from business_members where user_id = c.user_id) as empty
       from contacts c left join passwords w on w.user_id = c.user_id where c.kind = 'email' and c.value = $1`,
      [email],
    )
  )[0];

const taken = () => new Refused(409, 'That email already has an account. Sign in instead.', 'known');

/** Makes an empty account, which the rest of sign-up fills in. Someone who already has one and types the right password is let in. */
export async function join(db: Db, body: Body, ip: string, now: Date): Promise<string> {
  const email = readEmail(body.email);
  const before = await known(db, email);
  if (before && !before.empty) {
    // A guess is a guess, whichever form it's typed into.
    await countTry(db, 'password', email, ip, now);
    if (!(await isPassword(readTyped(body.password), before.hash))) throw taken();
    await forgetTries(db, email, ip);
    return before.user_id;
  }
  const password = readNew(body.password, email);
  await countTry(db, 'join', email, ip, now);
  const hash = await hashPassword(password);
  return db.tx(async (t) => {
    await t.query('select pg_advisory_xact_lock(hashtext($1))', [`contact:email:${email}`]);
    const there = await known(t, email);
    if (there && !there.empty) throw taken();
    // Whoever left it half done starts clean, and any browser still signed in to the old one is signed out.
    if (there) await t.query('delete from users where id = $1', [there.user_id]);
    const [made] = await t.query<{ id: string }>('insert into users (made_at) values ($1) returning id', [now]);
    await t.query(`insert into contacts (kind, value, user_id) values ('email', $1, $2)`, [email, made!.id]);
    await savePassword(t, made!.id, hash, now);
    return made!.id;
  });
}

/** A wrong password and an email we don't know get the same answer, and take as long. */
export async function signIn(db: Db, body: Body, ip: string, now: Date): Promise<string> {
  const email = readEmail(body.email);
  const typed = readTyped(body.password);
  await countTry(db, 'password', email, ip, now);
  const found = await known(db, email);
  if (!(await isPassword(typed, found?.hash))) throw new Refused(400, 'That email and password don’t match.', 'wrong');
  await forgetTries(db, email, ip);
  return found!.user_id;
}

const savePassword = (db: Db, user: string, hash: string, now: Date) =>
  db.query('insert into passwords (user_id, hash, changed_at) values ($1, $2, $3) on conflict (user_id) do update set hash = excluded.hash, changed_at = excluded.changed_at', [user, hash, now]);

type LinkKind = 'password' | 'confirm';
export const linkMinutes = 30;

const letters: Record<LinkKind, (link: string) => { subject: string; text: string }> = {
  password: (link) => ({ subject: 'Set a new password', text: `Open this link to set a new password for ${brand}. It works once, for ${linkMinutes} minutes.\n\n${link}\n\nIf you didn’t ask for this, ignore it. Your password hasn’t changed.` }),
  confirm: (link) => ({ subject: 'Is this your email?', text: `Open this link in the browser where you’re signed in to ${brand}. It works once, for ${linkMinutes} minutes.\n\n${link}\n\nIf you didn’t ask for this, ignore it.` }),
};

/** The key is after the #, so it never reaches a server log or another website. */
async function makeLink(db: Db, user: string, email: string, kind: LinkKind, now: Date): Promise<{ shown?: string }> {
  const key = newToken();
  await db.tx(async (t) => {
    await t.query('update email_links set used_at = $3 where user_id = $1 and kind = $2 and used_at is null', [user, kind, now]);
    await t.query('insert into email_links (hash, user_id, kind, made_at, ends_at) values ($1, $2, $3, $4, $5)', [hashToken(key), user, kind, now, new Date(now.getTime() + linkMinutes * 60_000)]);
  });
  const path = `/${kind === 'password' ? 'reset' : 'confirm'}#${key}`;
  if (isDemo()) return { shown: path };
  // Nobody waits for this, or the time it takes would say whether the email has an account.
  void sendLetter(email, letters[kind](siteLink(path))).catch(console.error);
  return {};
}

/** The answer is the same whether or not anyone has this email. Only a test copy shows the link. */
export async function askForPassword(db: Db, body: Body, ip: string, now: Date): Promise<{ shown?: string }> {
  const email = readEmail(body.email);
  if (!isDemo()) mustCarry('email');
  await countTry(db, 'link', email, ip, now);
  const found = await known(db, email);
  return found ? makeLink(db, found.user_id, email, 'password', now) : {};
}

export async function askToConfirm(db: Db, user: string, ip: string, now: Date): Promise<{ shown?: string }> {
  const [c] = await db.query<{ value: string }>(`select value from contacts where user_id = $1 and kind = 'email' and confirmed_at is null`, [user]);
  if (!c) throw new Refused(409, 'Your email is confirmed already.', 'done');
  if (!isDemo()) mustCarry('email');
  await countTry(db, 'link', c.value, ip, now);
  return makeLink(db, user, c.value, 'confirm', now);
}

const dead = () => new Refused(400, 'That link has stopped working. Ask for a new one.', 'dead');
const readKey = (value: unknown) => {
  if (typeof value !== 'string' || !/^[\w-]{43}$/.test(value)) throw dead();
  return hashToken(value);
};
const live = `kind = $2 and used_at is null and ends_at > $3`;

const confirmed = (db: Db, user: string, now: Date) => db.query(`update contacts set confirmed_at = coalesce(confirmed_at, $2) where user_id = $1 and kind = 'email'`, [user, now]);

/** Sets the password and signs everyone else out, because whoever has the old one shouldn't keep getting in. */
export async function resetPassword(db: Db, body: Body, now: Date): Promise<string> {
  const key = readKey(body.key);
  const [link] = await db.query<{ value: string }>(`select c.value from email_links l join contacts c on c.user_id = l.user_id and c.kind = 'email' where l.hash = $1 and l.kind = 'password' and l.used_at is null and l.ends_at > $2`, [key, now]);
  if (!link) throw dead();
  const hash = await hashPassword(readNew(body.password, link.value));
  return db.tx(async (t) => {
    const [used] = await t.query<{ user_id: string }>(`update email_links set used_at = $3 where hash = $1 and ${live} returning user_id`, [key, 'password', now]);
    if (!used) throw dead();
    await changed(t, used.user_id, hash, null, now);
    await confirmed(t, used.user_id, now);
    await forgetTries(t, link.value);
    return used.user_id;
  });
}

async function changed(db: Db, user: string, hash: string, stay: string | null, now: Date) {
  await savePassword(db, user, hash, now);
  await db.query('delete from sessions where user_id = $1 and ($2::uuid is null or id <> $2)', [user, stay]);
  await db.query('update email_links set used_at = $2 where user_id = $1 and used_at is null', [user, now]);
  await note(db, user, 'Changed the password', now);
}

export async function changePassword(db: Db, me: Session, body: Body, ip: string, now: Date) {
  const [mine] = await db.query<{ value: string; hash: string | null }>(`select c.value, w.hash from contacts c left join passwords w on w.user_id = c.user_id where c.user_id = $1 and c.kind = 'email'`, [me.userId]);
  if (!mine?.hash) throw new Refused(409, 'This account doesn’t have a password yet. Use “Forgot your password?” when you sign in.', 'none');
  const typed = readTyped(body.current);
  const next = readNew(body.password, mine.value);
  await countTry(db, 'password', mine.value, ip, now);
  if (!(await isPassword(typed, mine.hash))) throw new Refused(400, 'That’s not your password now.', 'wrong');
  await forgetTries(db, mine.value, ip);
  const hash = await hashPassword(next);
  await db.tx((t) => changed(t, me.userId, hash, me.id, now));
}

/** Only the person who's signed in can use their own link. Someone who made an account with your email can't have you confirm it for them. */
export async function confirmEmail(db: Db, me: Session, body: Body, now: Date) {
  const key = readKey(body.key);
  const [used] = await db.query(`update email_links set used_at = $3 where hash = $1 and ${live} and user_id = $4 returning user_id`, [key, 'confirm', now, me.userId]);
  if (!used) throw dead();
  await confirmed(db, me.userId, now);
}
