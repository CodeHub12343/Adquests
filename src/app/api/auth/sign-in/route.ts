import { arrive } from '@/server/arrive';
import { fromIp, route } from '@/server/http';
import { sweep } from '@/server/sessions';
import { signIn } from '@/server/signIn';

export const POST = route(async ({ req, db, body, now }) => {
  await sweep(db, now);
  return arrive(req, db, await signIn(db, body, await fromIp(), now), now);
});
