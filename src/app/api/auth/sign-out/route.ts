import { keepPerson, personToken, route } from '@/server/http';
import { endSession } from '@/server/sessions';

export const POST = route(async ({ db }) => {
  await endSession(db, await personToken());
  await keepPerson(null);
});
