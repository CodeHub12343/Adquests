import { arrive } from '@/server/arrive';
import { route } from '@/server/http';
import { resetPassword } from '@/server/signIn';

export const POST = route(async ({ req, db, body, now }) => arrive(req, db, await resetPassword(db, body, now), now));
