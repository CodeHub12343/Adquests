import { reword } from '@/server/ai/writing';
import { needPerson, route } from '@/server/http';

export const POST = route(async ({ db, body, now }) => reword(db, (await needPerson(db, now)).userId, body, now));
