import type { SignedIn } from '@/features/account/signIn';
import { businessOf, invitesFor, inviteWaits } from './businesses';
import type { Db } from './db';
import { agentOf, browserMark, keepPerson, personToken } from './http';
import { hasProfile, note, usedBrowser } from './people';
import { endSession, startSession } from './sessions';

/** What this account already opens. */
export const whatTheyHave = async (db: Db, user: string): Promise<SignedIn> => ({
  person: await hasProfile(db, user),
  business: (await businessOf(db, user)) !== null,
  invites: await invitesFor(db, user),
  confirmFirst: await inviteWaits(db, user),
});

/** Signs them in on this browser, whether or not they've finished an account. */
export async function arrive(req: Request, db: Db, user: string, now: Date): Promise<SignedIn> {
  const old = await personToken();
  const mark = await browserMark();
  const { token, has } = await db.tx(async (t) => {
    // Always a new session, so a token from before signing in is worth nothing.
    await endSession(t, old);
    const token = await startSession(t, user, agentOf(req), now);
    await usedBrowser(t, user, mark, now);
    const has = await whatTheyHave(t, user);
    if (has.person) await note(t, user, 'Signed in', now);
    return { token, has };
  });
  await keepPerson(token);
  return has;
}
