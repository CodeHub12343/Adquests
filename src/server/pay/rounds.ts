import type { Db } from '../db';
import { checkIfDue } from './check';
import { payCompany, type Hint, type PayCompany } from './company';
import { lookAtQuestion, settleBack, settleIn } from './incoming';
import { hearAboutOut, lookAtPayee, settleOut } from './outgoing';

/** Moves everything along at the practice company, inside the same change as whoever is looking. */
export async function settleActedAll(t: Db, now: Date) {
  const company = payCompany(t, now);
  if (!company?.acted) return;
  await settleIn(t, company, now);
  await settleBack(t, company, now);
  await settleOut(t, now, company);
}

const every = 15_000;
const kept = globalThis as { payRounds?: { last: number; busy: boolean } };

/** A little after someone uses the app: sends what's waiting, looks at what's on its way, and once a day checks everything. */
export async function payRounds(db: Db, now = new Date()) {
  const state = (kept.payRounds ??= { last: 0, busy: false });
  if (state.busy || now.getTime() - state.last < every) return;
  const company = payCompany(db, now);
  if (!company) return;
  state.busy = true;
  try {
    // The practice company is looked at whenever a page is, so only the check is left for it here.
    if (!company.acted) for (const job of [settleIn, settleBack]) await job(db, company, now).catch(console.error);
    if (!company.acted) await settleOut(db, now, company).catch(console.error);
    await checkIfDue(db, company, now).catch(console.error);
  } finally {
    state.busy = false;
    state.last = Date.now();
  }
}

/** Goes and looks at what a message was about. The message itself is never believed, so a late or repeated one does no harm. */
export async function hear(db: Db, company: PayCompany, hint: Hint, now: Date) {
  if (hint.what === 'in') {
    // The page that paid it might have been lost before we wrote its name down.
    if (hint.theirs) await db.query(`update payments set theirs = $3, state = 'open' where id = $1 and company = $2 and theirs is null and state = 'new'`, [hint.id, company.name, hint.theirs]);
    return settleIn(db, company, now, { id: hint.id });
  }
  if (hint.what === 'back') {
    const [r] = await db.query<{ id: string }>('select r.id from refunds r join payments p on p.id = r.payment where r.theirs = $1 and p.company = $2', [hint.id, company.name]);
    return r && settleBack(db, company, now, { id: r.id });
  }
  if (hint.what === 'question') return lookAtQuestion(db, company, hint.id, now);
  if (hint.what === 'payee') return lookAtPayee(db, company, hint.account, now);
  return hearAboutOut(db, company, hint.id, now);
}
