import { sendCode } from '@/server/codes';
import { fromIp, route } from '@/server/http';
import { readEmail } from '@/server/signIn';
import { staffPhone } from '@/server/staff';

/** The answer is the same whether or not the email is on the list, so nobody can find out who works here. */
export const POST = route(async ({ db, body, now }) => {
  const email = readEmail(body.email);
  return sendCode(db, email, await staffPhone(db, email, now), await fromIp(), now);
});
