import type { Db } from '../db';
import { checkClaims } from './checking';
import { fitCampaigns } from './fitting';
import { draftReplies } from './helping';
import { sumUp } from './summing';

const every = 15_000;
const kept = globalThis as { aiRounds?: { last: number; busy: boolean } };

/**
 * The jobs nobody waits for: sorting new ads, looking for claims, drafting replies and summing up. They run a little after
 * someone uses the app, each piece of work is only paid for once, and one that fails never stops the others.
 */
export async function thinkAhead(db: Db, now = new Date()) {
  const state = (kept.aiRounds ??= { last: 0, busy: false });
  if (state.busy || now.getTime() - state.last < every) return;
  state.busy = true;
  try {
    for (const job of [fitCampaigns, checkClaims, draftReplies, sumUp]) await job(db, now).catch(console.error);
  } finally {
    state.busy = false;
    state.last = Date.now();
  }
}
