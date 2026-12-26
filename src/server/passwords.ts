import { randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
import { longest, passwordProblem } from '@/features/account/password';
import { isDemo } from './demo';
import { Refused } from './refused';

/** How slow each guess is: about 32 MB and a tenth of a second or more. Raising these only affects passwords set from then on. */
const cost = { log: 15, r: 8, p: 3 };

const scramble = (password: string, salt: Buffer, { log, r, p }: typeof cost) =>
  new Promise<Buffer>((done, fail) => scrypt(password.normalize('NFKC'), salt, 32, { N: 2 ** log, r, p, maxmem: 256 * 2 ** log * r }, (e, key) => (e ? fail(e) : done(key))));

/**
 * Each one fills 32 MB for a moment, so a test copy does them in turn: many people signing up together would fill a small
 * server. A hosted app does as many together as Node allows, which is four.
 */
const kept = globalThis as { passwordLine?: Promise<unknown> };
const work = (...all: Parameters<typeof scramble>): Promise<Buffer> => {
  if (!isDemo()) return scramble(...all);
  const mine = (kept.passwordLine ?? Promise.resolve()).then(() => scramble(...all));
  // One that fails mustn't hold up the rest.
  kept.passwordLine = mine.catch(() => {});
  return mine;
};

/** The settings travel with each hash, so old ones still work after the cost goes up. */
export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16);
  return ['scrypt', cost.log, cost.r, cost.p, salt.toString('base64'), (await work(password, salt, cost)).toString('base64')].join('$');
}

const nobody = ['scrypt', cost.log, cost.r, cost.p, randomBytes(16).toString('base64'), randomBytes(32).toString('base64')].join('$');

/** With no hash it does the same amount of work, so the time it takes doesn't say whether someone has an account. */
export async function isPassword(typed: string, hash: string | null | undefined): Promise<boolean> {
  const [, log, r, p, salt, key] = (hash ?? nobody).split('$') as [string, string, string, string, string, string];
  const made = await work(typed, Buffer.from(salt, 'base64'), { log: Number(log), r: Number(r), p: Number(p) });
  return timingSafeEqual(made, Buffer.from(key, 'base64')) && !!hash;
}

/** What someone typed to get in. Never trimmed, because a space can be part of it. */
export function readTyped(value: unknown): string {
  if (typeof value !== 'string' || !value) throw new Refused(400, 'Type your password.');
  if (value.length > longest * 2) throw new Refused(400, 'That email and password don’t match.', 'wrong');
  return value;
}

/** One they'd like to use from now on. */
export function readNew(value: unknown, email: string): string {
  const password = typeof value === 'string' ? value : '';
  const problem = passwordProblem(password, email);
  if (problem) throw new Refused(400, problem, 'password');
  return password;
}
