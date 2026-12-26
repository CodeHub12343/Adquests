import type { Rank } from '@/data/ranks';
import { newProgress, type Progress } from '@/features/account/standing';
import type { Db } from './db';

type Row = { rank: Rank; reached: Progress['reached']; points: Progress['points']; skills: string[]; id_checked: boolean; friends: string[] };

/** Locks this person's row, so two things they do at once are taken one at a time. */
export async function lockProgress(db: Db, userId: string): Promise<Progress> {
  await db.query('insert into standings (user_id, points) values ($1, $2::jsonb) on conflict do nothing', [userId, JSON.stringify(newProgress.points)]);
  return progressOf((await db.query<Row>('select rank, reached, points, skills, id_checked, friends from standings where user_id = $1 for update', [userId]))[0]);
}

const progressOf = (r: Row | undefined): Progress => (r ? { rank: r.rank, reached: r.reached, points: r.points, skills: r.skills, idChecked: r.id_checked, friends: r.friends } : newProgress);

export async function readProgress(db: Db, userId: string): Promise<Progress> {
  return progressOf((await db.query<Row>('select rank, reached, points, skills, id_checked, friends from standings where user_id = $1', [userId]))[0]);
}

/** Their ID has been checked, here or by the payment company. Anything waiting for it can go. */
export async function idPassed(db: Db, userId: string) {
  await db.query('update standings set id_checked = true where user_id = $1', [userId]);
  await db.query('update users set id_wanted_at = null where id = $1', [userId]);
}
