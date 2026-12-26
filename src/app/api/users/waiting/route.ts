import { needPerson, route } from '@/server/http';
import { waitForCountry } from '@/server/people';

export const POST = route(async ({ db, body, now }) => void (await waitForCountry(db, (await needPerson(db, now)).userId, body.country, now)));
