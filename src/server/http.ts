import { cookies, headers } from 'next/headers';
import { after } from 'next/server';
import { thinkAhead } from './ai/rounds';
import { getDb, type Db } from './db';
import { isDemo } from './demo';
import { pieceSize } from './media';
import { forgetRounds } from './forget';
import { lookRounds } from './fraud';
import { payRounds } from './pay/rounds';
import { slowDown } from './pace';
import { Refused, type Body } from './refused';
import { hashIp, hashMark, hashToken, newToken } from './secrets';
import { personQuiet, readSession, readStaffSession, staffMost, type Session } from './sessions';

// The __Host- prefix makes browsers refuse the cookie unless it's https and only for this exact site. Demo mode has no https.
const safe = () => !isDemo();
const cookieName = (name: string) => (safe() ? `__Host-${name}` : name);
const person = () => cookieName('paymenow');
const staff = () => cookieName('paymenow-staff');
const browser = () => cookieName('paymenow-browser');

export const personToken = async () => (await cookies()).get(person())?.value;
export const staffToken = async () => (await cookies()).get(staff())?.value;

async function put(name: string, token: string | null, seconds: number, sameSite: 'lax' | 'strict') {
  (await cookies()).set(name, token ?? '', { httpOnly: true, secure: safe(), sameSite, path: '/', maxAge: token ? seconds : 0 });
}
export const keepPerson = (token: string | null) => put(person(), token, personQuiet / 1000, 'lax');
export const keepStaff = (token: string | null) => put(staff(), token, staffMost / 1000, 'strict');

/** A random number that stays in this browser, so we can tell when many accounts use the same one. */
export async function browserMark(): Promise<string> {
  const known = (await cookies()).get(browser())?.value;
  const token = known && /^[\w-]{43}$/.test(known) ? known : newToken();
  await put(browser(), token, 400 * 86_400, 'lax');
  return hashMark(token);
}

export async function needPerson(db: Db, now: Date): Promise<Session> {
  const me = await readSession(db, await personToken(), now);
  if (!me) throw new Refused(401, 'You’ve been signed out. Sign in again to carry on.');
  return me;
}

export async function needStaff(db: Db, now: Date, active = true): Promise<string> {
  const id = await readStaffSession(db, await staffToken(), now, active);
  if (!id) throw new Refused(401, 'You’ve been signed out.');
  return id;
}

/** The last address in the list is the one our own host added. Anything before it could be made up. */
export async function fromIp(): Promise<string> {
  const chain = (await headers()).get('x-forwarded-for')?.split(',') ?? [];
  return hashIp(chain.at(-1)?.trim() || 'unknown');
}

export const agentOf = (req: Request) => (req.headers.get('user-agent') ?? '').slice(0, 300);

/** Only our own pages may change anything, so another website can't use someone's sign-in behind their back. */
function fromHere(req: Request) {
  const origin = req.headers.get('origin');
  const host = req.headers.get('host');
  return !!origin && !!host && URL.canParse(origin) && new URL(origin).host === host;
}

const biggest = 64 * 1024;

async function readBody(req: Request): Promise<Body> {
  if (!req.headers.get('content-type')?.startsWith('application/json')) throw new Refused(415, 'We couldn’t read that.');
  if (Number(req.headers.get('content-length') ?? 0) > biggest) throw new Refused(413, 'That’s too much to send at once.');
  const text = await req.text();
  if (text.length > biggest) throw new Refused(413, 'That’s too much to send at once.');
  try {
    const body: unknown = JSON.parse(text);
    if (typeof body === 'object' && body !== null && !Array.isArray(body)) return body as Body;
  } catch {
    // Falls through to the same answer.
  }
  throw new Refused(400, 'We couldn’t read that.');
}

type Work = (it: { req: Request; db: Db; now: Date; body: Body }) => Promise<unknown>;

// When something's too big we stop reading halfway, so that connection can't be used for anything else.
const answer = (data: unknown, status = 200) => Response.json(data, { status, headers: { 'cache-control': 'no-store', ...(status === 413 && { connection: 'close' }) } });

async function safely(work: () => Promise<unknown>): Promise<Response> {
  try {
    return answer((await work()) ?? { ok: true });
  } catch (e) {
    if (e instanceof Refused) return answer({ message: e.message, code: e.code }, e.status);
    console.error(e);
    return answer({ message: 'Something went wrong on our side. Try again in a minute.' }, 500);
  }
}

/** Nobody using the app comes close to these. A program trying things over and over does. */
async function inTurn() {
  const now = Date.now();
  const token = (await personToken()) ?? (await staffToken());
  // With no address there's no host in front of us, so everyone would look like one person.
  const from = (await headers()).get('x-forwarded-for') ? await fromIp() : null;
  if ((token && !slowDown(`who:${hashToken(token)}`, 300, now)) || (from && !slowDown(`from:${from}`, 1200, now))) throw new Refused(429, 'That’s a lot at once. Wait a minute and try again.');
}

const onlyOurs = (req: Request) => {
  if (!fromHere(req)) throw new Refused(403, 'That has to come from our own pages.');
};

/** Wraps every API route, so none of them can forget these checks. */
export const route = (work: Work) => (req: Request) =>
  safely(async () => {
    await inTurn();
    const changes = req.method !== 'GET';
    if (changes) onlyOurs(req);
    const body = changes ? await readBody(req) : {};
    const db = await getDb();
    // Once they have their answer, so nobody ever waits for it.
    after(() => Promise.all([thinkAhead(db), payRounds(db), lookRounds(db), forgetRounds(db)]));
    return work({ req, db, now: new Date(), body });
  });

/** The same, for a piece of a file. It stops reading as soon as there's too much. */
export const pieceRoute = (req: Request, work: (it: { db: Db; now: Date; bytes: Uint8Array }) => Promise<unknown>) =>
  safely(async () => {
    await inTurn();
    onlyOurs(req);
    if (req.headers.get('content-type') !== 'application/octet-stream' || !req.body) throw new Refused(415, 'We couldn’t read that.');
    const parts: Uint8Array[] = [];
    let size = 0;
    for await (const part of req.body as unknown as AsyncIterable<Uint8Array>) {
      size += part.length;
      if (size > pieceSize) throw new Refused(413, 'That’s too much to send at once.');
      parts.push(part);
    }
    return work({ db: await getDb(), now: new Date(), bytes: Buffer.concat(parts) });
  });
