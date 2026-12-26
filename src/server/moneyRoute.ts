import type { Db } from './db';
import { needPerson, route } from './http';
import { Refused, type Body } from './refused';
import { standingOf } from './standing';

type Work<T> = (db: Db, userId: string, body: Body, now: Date, first: T) => Promise<object | void>;
/** Anything slow, like asking the AI. It's done before the money part starts, so nobody else waits for it. */
type First<T> = (db: Db, userId: string, body: Body, now: Date) => Promise<T>;

/** Every request about someone's own money. It all happens or none of it does, and the answer always says where they stand. */
export const moneyRoute = <T = undefined>(work?: Work<T>, first?: First<T>) =>
  route(async ({ db, body, now }) => {
    const { userId } = await needPerson(db, now);
    const [about] = await db.query<{ closed: boolean }>('select u.closed_at is not null as closed from users u join profiles p on p.user_id = u.id where u.id = $1', [userId]);
    if (!about) throw new Refused(404, 'Finish making your account first.');
    if (work && about.closed) throw new Refused(409, 'This account is closed. Open it again first.');
    const found = (await first?.(db, userId, body, now)) as T;
    const did = work && (await db.tx((t) => work(t, userId, body, now, found)));
    return { ...did, standing: await db.tx((t) => standingOf(t, userId, now)) };
  });
