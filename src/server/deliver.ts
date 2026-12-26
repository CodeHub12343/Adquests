import { Refused } from './refused';

export type Letter = { subject: string; text: string };

/**
 * Who carries our messages. Both are empty until the owner picks an email company and a text message company, so a hosted app
 * says it can't send them instead of pretending it did. Emails take links. Text messages only ever take staff codes.
 */
const carriers: { email: ((to: string, letter: Letter) => Promise<void>) | null; phone: ((to: string, code: string, minutes: number) => Promise<void>) | null } = { email: null, phone: null };

/** Says so before anything is saved, and says the same whoever asked. */
export function mustCarry(kind: keyof typeof carriers) {
  if (carriers[kind] && (kind === 'phone' || process.env.PAYMENOW_SITE)) return;
  console.error(kind === 'phone' ? 'No company is set up to send text messages. See src/server/deliver.ts.' : 'Emails need a company to send them (src/server/deliver.ts) and PAYMENOW_SITE.');
  throw new Refused(503, `We can’t send ${kind === 'email' ? 'emails' : 'text messages'} right now. Please try again later.`);
}

export async function textCode(to: string, code: string, minutes: number) {
  mustCarry('phone');
  await carriers.phone!(to, code, minutes);
}

export async function sendLetter(to: string, letter: Letter) {
  mustCarry('email');
  await carriers.email!(to, letter);
}

/** Our own address, set by hand. A link must never use the address in a request, because whoever sends the request can make that up. */
export const siteLink = (path: string) => new URL(path, process.env.PAYMENOW_SITE).href;
