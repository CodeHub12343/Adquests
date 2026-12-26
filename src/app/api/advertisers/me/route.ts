import { businessOf, saveCompany, saveOwner, saveSettings, sendProof, startBusiness } from '@/server/businesses';
import { businessView } from '@/server/campaigns';
import { needPerson, route } from '@/server/http';
import { oneOf } from '@/server/refused';

export const GET = route(async ({ db, now }) => {
  const { userId } = await needPerson(db, now);
  return (await db.tx((t) => businessView(t, userId, now))) ?? { business: null };
});

export const POST = route(async ({ db, body, now }) => {
  const { userId } = await needPerson(db, now);
  await db.tx((t) => startBusiness(t, userId, body, now));
  return { business: await businessOf(db, userId) };
});

export const PATCH = route(async ({ db, body, now }) => {
  const { userId } = await needPerson(db, now);
  const part = oneOf(body.part, ['company', 'owner', 'proof', 'settings'] as const);
  await db.tx((t) => (part === 'company' ? saveCompany(t, userId, body) : part === 'owner' ? saveOwner(t, userId, body, now) : part === 'proof' ? sendProof(t, userId, body) : saveSettings(t, userId, body)));
  return { business: await businessOf(db, userId) };
});
