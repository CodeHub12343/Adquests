import { understandWords } from '@/server/ai/understand';
import { needPerson, route } from '@/server/http';

export const POST = route(async ({ db, body, now }) => understandWords(db, (await needPerson(db, now)).userId, body, now));
