import { redirect } from 'next/navigation';
import { cache } from 'react';
import { mayDo } from '@/features/business/team';
import { jobsOff } from './ai/ask';
import { businessView } from './campaigns';
import { getDb } from './db';
import { isDemo } from './demo';
import { personToken, staffToken } from './http';
import { profileOf } from './people';
import { rulesToday, signUpRules } from './records';
import { readSession, readStaffSession } from './sessions';
import { adminRecords } from './staff';
import { standingOf } from './standing';

/** For pages: who has opened this one. Each is looked up once per page. */
const session = cache(async () => {
  // Read first, so Next knows the page depends on who's asking and never builds it ahead of time.
  const token = await personToken();
  return token ? readSession(await getDb(), token, new Date()) : null;
});

export const signedIn = async () => (await session()) !== null;

export async function personHere() {
  const s = await session();
  if (!s) return null;
  const db = await getDb();
  const profile = await profileOf(db, s);
  return { profile, standing: profile && (await db.tx((t) => standingOf(t, s.userId, new Date()))) };
}

export const businessHere = cache(async () => {
  const s = await session();
  if (!s) return null;
  return { view: await (await getDb()).tx((t) => businessView(t, s.userId, new Date())) };
});

/** The wallet and invoices are for the owner and the money manager. */
export async function moneyOnly() {
  const role = (await businessHere())?.view?.business.role;
  if (role && !mayDo(role, 'money')) redirect('/business/dashboard');
}

export async function staffHere() {
  const token = await staffToken();
  if (!token) return null;
  const db = await getDb();
  const now = new Date();
  const me = await readStaffSession(db, token, now, true);
  return me && { me, records: await adminRecords(db, now), sample: isDemo() };
}

/** Prices, limits and scores, as staff last set them, and what the AI is doing. */
export const rulesHere = cache(async () => {
  const { terms, ai } = await rulesToday(await getDb(), new Date());
  return { terms, aiOff: jobsOff(ai.off) };
});

export const signUpRulesToday = async () => signUpRules(await getDb(), new Date());
