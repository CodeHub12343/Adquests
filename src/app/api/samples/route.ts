import { businessView } from '@/server/campaigns';
import { agentOf, keepPerson, keepStaff, personToken, route, staffToken } from '@/server/http';
import { sweepMedia } from '@/server/media';
import { profileOf } from '@/server/people';
import { setSample } from '@/server/samples';
import { endSession, endStaffSession, readSession, startSession, startStaffSession } from '@/server/sessions';

/** SAMPLE: signs this browser in as someone made up. It answers "nothing here" anywhere but on this computer. */
export const POST = route(async ({ req, db, body, now }) => {
  const who = await db.tx((t) => setSample(t, body, now));
  // Starting a sample business again leaves its old files behind.
  await sweepMedia(db);
  if ('staff' in who) {
    await endStaffSession(db, await staffToken());
    await keepStaff(await startStaffSession(db, who.staff, now));
    return {};
  }
  await endSession(db, await personToken());
  const token = await startSession(db, who.user, agentOf(req), now);
  await keepPerson(token);
  const session = (await readSession(db, token, now))!;
  await db.query('update sessions set known = true where id = $1', [session.id]);
  return { profile: await profileOf(db, session), draft: body.draft === true ? ((await businessView(db, who.user, now))?.kept.campaigns[0]?.id ?? null) : null };
});
