import { answerInvite } from '@/server/businesses';
import { needPerson, route } from '@/server/http';
import { yes } from '@/server/refused';

export const POST = route(async ({ db, body, now }) => {
  const { userId } = await needPerson(db, now);
  await db.tx((t) => answerInvite(t, userId, body.id, yes(body.accept), now));
});
