import { needPerson, route } from '@/server/http';
import { answerForDevice, profileOf } from '@/server/people';
import { oneOf } from '@/server/refused';

export const POST = route(async ({ db, body, now }) => {
  const me = await needPerson(db, now);
  await db.tx((t) => answerForDevice(t, me, body.id, oneOf(body.answer, ['mine', 'stranger', 'out', 'all'] as const), now));
  return profileOf(db, me);
});
