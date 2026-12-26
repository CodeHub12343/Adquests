import { whatTheyHave } from '@/server/arrive';
import { needPerson, route } from '@/server/http';
import { confirmEmail } from '@/server/signIn';

export const POST = route(async ({ db, body, now }) => {
  const me = await needPerson(db, now);
  await confirmEmail(db, me, body, now);
  return whatTheyHave(db, me.userId);
});
