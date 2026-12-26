import { fromIp, needPerson, route } from '@/server/http';
import { askToConfirm } from '@/server/signIn';

export const POST = route(async ({ db, now }) => askToConfirm(db, (await needPerson(db, now)).userId, await fromIp(), now));
