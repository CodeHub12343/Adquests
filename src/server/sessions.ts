import type { Db } from './db';
import { hashToken, newToken } from './secrets';

const day = 86_400_000;
/** People are signed out after 30 quiet days, and after 90 days whatever they do. */
export const personQuiet = 30 * day;
const personMost = 90 * day;
/** Staff are signed out after 15 quiet minutes, and at the end of a long day. */
export const staffQuiet = 15 * 60_000;
export const staffMost = 12 * 3_600_000;

const later = (now: Date, ms: number) => new Date(now.getTime() + ms);

/** "iPhone", "Windows computer": enough for someone to recognise it, and no more than the browser already tells us. */
export function nameDevice(agent: string): { device: string; kind: 'phone' | 'laptop' } {
  if (/iPhone|iPod/.test(agent)) return { device: 'iPhone', kind: 'phone' };
  if (/iPad/.test(agent)) return { device: 'iPad', kind: 'phone' };
  if (/Android/.test(agent)) return { device: 'Android phone', kind: 'phone' };
  if (/Windows/.test(agent)) return { device: 'Windows computer', kind: 'laptop' };
  if (/Macintosh|Mac OS/.test(agent)) return { device: 'Mac', kind: 'laptop' };
  if (/CrOS/.test(agent)) return { device: 'Chromebook', kind: 'laptop' };
  return { device: 'Another device', kind: 'laptop' };
}

/** Signs someone in and gives back the token for their cookie. The token itself is never saved. */
export async function startSession(db: Db, userId: string, agent: string, now: Date): Promise<string> {
  const token = newToken();
  const { device, kind } = nameDevice(agent);
  const [others] = await db.query<{ n: number }>('select count(*)::int as n from sessions where user_id = $1 and ends_at > $2 and seen_at > $3', [userId, now, later(now, -personQuiet)]);
  // With nobody else signed in there's nobody to warn. Otherwise the other devices ask "Was this you?".
  await db.query('insert into sessions (token, user_id, made_at, seen_at, ends_at, device, kind, known) values ($1, $2, $3, $3, $4, $5, $6, $7)', [hashToken(token), userId, now, later(now, personMost), device, kind, others!.n === 0]);
  return token;
}

export type Session = { id: string; userId: string };

export async function readSession(db: Db, token: string | undefined, now: Date): Promise<Session | null> {
  if (!token) return null;
  const [s] = await db.query<{ id: string; user_id: string; seen_at: Date }>('select id, user_id, seen_at from sessions where token = $1 and ends_at > $2 and seen_at > $3', [hashToken(token), now, later(now, -personQuiet)]);
  if (!s) return null;
  if (now.getTime() - s.seen_at.getTime() > 5 * 60_000) await db.query('update sessions set seen_at = $2 where id = $1', [s.id, now]);
  return { id: s.id, userId: s.user_id };
}

export const endSession = async (db: Db, token: string | undefined) => void (token && (await db.query('delete from sessions where token = $1', [hashToken(token)])));

export async function startStaffSession(db: Db, staffId: string, now: Date): Promise<string> {
  const token = newToken();
  await db.query('insert into staff_sessions (token, staff_id, made_at, seen_at, ends_at) values ($1, $2, $3, $3, $4)', [hashToken(token), staffId, now, later(now, staffMost)]);
  return token;
}

/** `active` is false for the page checking by itself, so an empty desk still gets signed out. */
export async function readStaffSession(db: Db, token: string | undefined, now: Date, active: boolean): Promise<string | null> {
  if (!token) return null;
  const [s] = await db.query<{ id: string; staff_id: string }>(
    'select s.id, s.staff_id from staff_sessions s join staff on staff.id = s.staff_id and staff.left_at is null where s.token = $1 and s.ends_at > $2 and s.seen_at > $3',
    [hashToken(token), now, later(now, -staffQuiet)],
  );
  if (s && active) await db.query('update staff_sessions set seen_at = $2 where id = $1', [s.id, now]);
  return s?.staff_id ?? null;
}

export const endStaffSession = async (db: Db, token: string | undefined) => void (token && (await db.query('delete from staff_sessions where token = $1', [hashToken(token)])));

/** Clears what nobody can use any more. Someone who started signing up and never finished is forgotten after a day. */
export async function sweep(db: Db, now: Date) {
  await db.query('delete from sessions where ends_at < $1 or seen_at < $2', [now, later(now, -personQuiet)]);
  await db.query('delete from staff_sessions where ends_at < $1 or seen_at < $2', [now, later(now, -staffQuiet)]);
  await db.query('delete from sign_in_codes where made_at < $1', [later(now, -2 * day)]);
  await db.query('delete from sign_in_tries where at < $1', [later(now, -day)]);
  await db.query('delete from email_links where ends_at < $1', [later(now, -day)]);
  // Someone we've forgotten still has payment records, and those need the empty account they point to.
  await db.query('delete from users u where u.made_at < $1 and u.forgotten_at is null and not exists (select 1 from profiles where user_id = u.id) and not exists (select 1 from business_members where user_id = u.id)', [later(now, -day)]);
}
