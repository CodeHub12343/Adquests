import type { Address } from './codes';
import { embedded, hosted, migrate, type Db } from './db';
import { lookAtPayment, startPayment } from './pay/incoming';
import { playPractice } from './pay/practice';

/** A new, empty database that's gone when the tests end. */
export async function emptyDb(): Promise<Db> {
  const db = await embedded();
  await migrate(db);
  return db;
}

/**
 * The main database for a test file. Set TEST_DATABASE_URL to an empty PostgreSQL, one file at a time, to run the same
 * checks through the hosted driver. It won't touch a database with anything in it.
 */
export async function testDb(): Promise<Db> {
  const url = process.env.TEST_DATABASE_URL;
  if (!url) return emptyDb();
  const db = await hosted(url);
  const [any] = await db.query("select 1 from information_schema.tables where table_schema = 'public'");
  if (any) throw new Error('TEST_DATABASE_URL has tables in it already. Use an empty database.');
  await migrate(db);
  return db;
}

/** Whoever has this contact, already confirmed. A new one gets an empty account. */
export async function userFor(db: Db, a: Address, now: Date): Promise<string> {
  const [known] = await db.query<{ user_id: string }>('select user_id from contacts where kind = $1 and value = $2', [a.kind, a.value]);
  if (known) return known.user_id;
  const [made] = await db.query<{ id: string }>('insert into users (made_at) values ($1) returning id', [now]);
  await db.query('insert into contacts (kind, value, user_id, confirmed_at) values ($1, $2, $3, $4)', [a.kind, a.value, made!.id, now]);
  return made!.id;
}

export const minutes = (now: Date, n: number) => new Date(now.getTime() + n * 60_000);
export const days = (now: Date, n: number) => minutes(now, n * 24 * 60);

/** The message someone would see when something is refused, or "allowed". */
export const refusal = (work: Promise<unknown>) => work.then(() => 'allowed', (e: Error) => e.message);

/** A business paying in through the practice company, from the page to the books. Bank money still has to land. */
export async function payIn(db: Db, user: string, amount: number, by: 'card' | 'bank', now: Date, move: 'pay' | 'refuse' = 'pay') {
  const id = crypto.randomUUID();
  await startPayment(db, user, { id, amount, by }, now, 'https://app.example');
  await db.tx((t) => playPractice(t, `in:${id}`, move, now));
  await lookAtPayment(db, user, id, now);
  return id;
}
