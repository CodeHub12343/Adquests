import { writeQuestions } from '@/server/ai/writing';
import { needPerson, route } from '@/server/http';

export const POST = route(async ({ db, body, now }) => writeQuestions(db, (await needPerson(db, now)).userId, body, now));
