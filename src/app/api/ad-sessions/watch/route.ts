import { keepWatching } from '@/server/earning';
import { needPerson, route } from '@/server/http';

/** The player checks in here every few seconds. It's quick, so it doesn't work out where they stand each time. */
export const POST = route(async ({ db, body, now }) => {
  const { userId } = await needPerson(db, now);
  await db.tx((t) => keepWatching(t, userId, body, now));
});
