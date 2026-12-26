import { businessOf, invite, removeMember, setJob } from '@/server/businesses';
import { needPerson, route } from '@/server/http';
import type { Db } from '@/server/db';
import type { Body } from '@/server/refused';

const change = (work: (db: Db, userId: string, body: Body, now: Date) => Promise<void>) =>
  route(async ({ db, body, now }) => {
    const { userId } = await needPerson(db, now);
    await db.tx((t) => work(t, userId, body, now));
    return { business: await businessOf(db, userId) };
  });

export const POST = change(invite);
export const PATCH = change(setJob);
export const DELETE = change(removeMember);
