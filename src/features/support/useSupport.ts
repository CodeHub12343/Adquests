import { trouble } from '@/components/Notice';
import { money, useStanding } from '@/features/account/money';
import type { Thread } from './threads';

/** What they've asked our staff, and the answers. The server keeps it, so it's the same on every device. */
export const useSupport = (): readonly Thread[] => useStanding().threads;

/** Each of these says whether it arrived. */
async function send(path: string, body: object) {
  const done = await money('POST', path, body);
  trouble.set(done.ok ? null : done.message);
  return done.ok;
}

export const askPerson = (text: string) => send('/api/support', { text });
export const writeBack = (thread: string, text: string) => send('/api/support', { thread, text });
export const markRead = (thread: string) => void money('POST', '/api/support/read', { thread });

/** Asks a person to look at something. Asking twice about the same thing keeps the first one. */
export const report = (about: string, why: string) => send('/api/support', { about, text: why });
export const useReported = (about: string) => useSupport().some((t) => t.about === about);
