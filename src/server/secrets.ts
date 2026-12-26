import { createHash, createHmac, randomBytes, randomInt, timingSafeEqual } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { dataFolder } from './db';

let secret: string | undefined;

/** The key behind every code. A hosted app must be given one. This computer makes its own. */
function key(): string {
  if (secret) return secret;
  const given = process.env.AUTH_SECRET;
  if (given && given.length >= 32) return (secret = given);
  if (process.env.DATABASE_URL) throw new Error('Set AUTH_SECRET to at least 32 random characters.');
  const file = path.join(dataFolder(), 'secret');
  if (!existsSync(file)) {
    mkdirSync(dataFolder(), { recursive: true });
    writeFileSync(file, randomBytes(32).toString('hex'), { mode: 0o600 });
  }
  return (secret = readFileSync(file, 'utf8').trim());
}

export const newCode = () => String(randomInt(1_000_000)).padStart(6, '0');
/** Tied to its own row, so a hash can't be tried against another code. */
export const hashCode = (id: string, code: string) => createHmac('sha256', key()).update(`${id}:${code}`).digest('hex');
export const same = (a: string, b: string) => a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b));

/** The same for an email someone typed, so counting tries doesn't leave a list of who tried. */
export const hashWho = (email: string) => createHmac('sha256', key()).update(`who:${email}`).digest('hex').slice(0, 32);

export const newToken = () => randomBytes(32).toString('base64url');
/** Only this is kept, so a stolen copy of the database can't sign anyone in. */
export const hashToken = (token: string) => createHash('sha256').update(token).digest('hex');
/** Enough to count requests from one place without keeping the address itself. */
export const hashIp = (ip: string) => createHmac('sha256', key()).update(`ip:${ip}`).digest('hex').slice(0, 24);
/** The same for the number we leave in a browser, so the list of them is no use to anyone who takes it. */
export const hashMark = (mark: string) => createHmac('sha256', key()).update(`browser:${mark}`).digest('hex').slice(0, 32);
