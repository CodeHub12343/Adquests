import { needPerson, route } from '@/server/http';
import { startUpload } from '@/server/media';

/** Says a file is coming, and gives it an id. */
export const POST = route(async ({ db, body, now }) => {
  const { userId } = await needPerson(db, now);
  return db.tx((t) => startUpload(t, userId, body, now));
});
