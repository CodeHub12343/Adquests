import { fromIp, route } from '@/server/http';
import { askForPassword } from '@/server/signIn';

export const POST = route(async ({ db, body, now }) => askForPassword(db, body, await fromIp(), now));
