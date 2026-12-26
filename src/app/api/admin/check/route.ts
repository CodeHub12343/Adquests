import { useCode } from '@/server/codes';
import { keepStaff, route, staffToken } from '@/server/http';
import { Refused } from '@/server/refused';
import { endStaffSession, startStaffSession } from '@/server/sessions';
import { readEmail } from '@/server/signIn';
import { staffArrives } from '@/server/staff';

export const POST = route(async ({ db, body, now }) => {
  const email = readEmail(body.email);
  if ((await useCode(db, email, body.code, now)) !== 'right') throw new Refused(400, 'That didn’t work. Check the email and the code.');
  const old = await staffToken();
  const token = await db.tx(async (t) => {
    const id = await staffArrives(t, email, now);
    await endStaffSession(t, old);
    return startStaffSession(t, id, now);
  });
  await keepStaff(token);
});
