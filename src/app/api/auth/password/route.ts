import { fromIp, needPerson, route } from '@/server/http';
import { changePassword } from '@/server/signIn';

export const POST = route(async ({ db, body, now }) => changePassword(db, await needPerson(db, now), body, await fromIp(), now));
