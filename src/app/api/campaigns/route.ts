import { businessView, doBusiness } from '@/server/campaigns';
import { needPerson, route } from '@/server/http';

export const POST = route(async ({ db, body, now }) => {
  const { userId } = await needPerson(db, now);
  await db.tx((t) => doBusiness(t, userId, body, now));
  return db.tx((t) => businessView(t, userId, now));
});
