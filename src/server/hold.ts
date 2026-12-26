import type { Hold } from '@/features/account/standing';
import type { Db } from './db';

type Row = { payouts_paused: boolean; paused_at: Date | null; paused_why: string | null; id_wanted_at: Date | null };

const dayOf = (at: Date) => at.toISOString().slice(0, 10).replaceAll('-', '');

/** What to tell someone whose payouts we've stopped. Everyone is told why. */
export async function holdOn(db: Db, userId: string): Promise<Hold | null> {
  const [u] = await db.query<Row>('select payouts_paused, paused_at, paused_why, id_wanted_at from users where id = $1', [userId]);
  if (u?.payouts_paused) {
    const at = u.paused_at ?? new Date(0);
    return { kind: 'paused', why: u.paused_why ?? 'One of us is checking your account.', at: at.toISOString(), about: `pause-${dayOf(at)}` };
  }
  if (u?.id_wanted_at) return { kind: 'id', why: 'We need to see that this account belongs to one person.', at: u.id_wanted_at.toISOString(), about: `id-${dayOf(u.id_wanted_at)}` };
  return null;
}

/** Stops payouts for these people, except anyone already stopped, and says who that was. */
export const pauseAll = async (db: Db, users: readonly string[], why: string, by: string, now: Date) =>
  (await db.query<{ id: string }>('update users set payouts_paused = true, paused_at = $2, paused_why = $3, paused_by = $4 where id = any($1::uuid[]) and not payouts_paused returning id', [users, now, why, by])).map((u) => u.id);

export const startAgain = async (db: Db, users: readonly string[]) =>
  (await db.query<{ id: string }>('update users set payouts_paused = false, paused_at = null, paused_why = null, paused_by = null where id = any($1::uuid[]) and payouts_paused returning id', [users])).map((u) => u.id);
