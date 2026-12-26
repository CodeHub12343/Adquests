import { needPerson, route } from '@/server/http';
import { createProfile, profileOf, saveChoices } from '@/server/people';
import { Refused } from '@/server/refused';
import { signUpRules } from '@/server/records';

export const GET = route(async ({ db, now }) => {
  const me = await profileOf(db, await needPerson(db, now));
  if (!me) throw new Refused(404, 'Finish making your account first.');
  return me;
});

export const POST = route(async ({ db, body, now }) => {
  const session = await needPerson(db, now);
  const rules = await signUpRules(db, now);
  await db.tx((t) => createProfile(t, session.userId, body, rules, now));
  return profileOf(db, session);
});

export const PATCH = route(async ({ db, body, now }) => {
  const { userId } = await needPerson(db, now);
  await db.tx((t) => saveChoices(t, userId, body, now));
});
