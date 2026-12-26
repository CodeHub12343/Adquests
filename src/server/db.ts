import { cpSync, existsSync, mkdirSync, readFileSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { steps } from './schema';

export type Db = {
  query<T = Record<string, unknown>>(sql: string, values?: readonly unknown[]): Promise<T[]>;
  /** Everything inside happens, or none of it does. Only use the `db` it hands over. */
  tx<T>(work: (db: Db) => Promise<T>): Promise<T>;
  /** Several statements at once, with no values. */
  script(sql: string): Promise<void>;
  close(): Promise<void>;
};

type Runner = { query(sql: string, values?: unknown[]): Promise<{ rows: unknown[] }>; script(sql: string): Promise<unknown> };

const inside = (r: Runner): Db => {
  const db: Db = {
    query: async <T>(sql: string, values: readonly unknown[] = []) => (await r.query(sql, [...values])).rows as T[],
    script: async (sql) => void (await r.script(sql)),
    tx: (work) => work(db),
    close: async () => {},
  };
  return db;
};

/** PostgreSQL that runs inside the app, for this computer and for tests. No folder means it's forgotten afterwards. */
export async function embedded(folder?: string): Promise<Db> {
  const { PGlite } = await import('@electric-sql/pglite');
  // It sets aside 128 MB for itself unless told otherwise, and a small test server has 512 for everything.
  const lite = await PGlite.create(folder, { startParams: [...PGlite.defaultStartParams, '-c', 'shared_buffers=16MB'] });
  return {
    ...inside({ query: (sql, values) => lite.query(sql, values), script: (sql) => lite.exec(sql) }),
    tx: (work) => lite.transaction((t) => work(inside({ query: (sql, values) => t.query(sql, values), script: (sql) => t.exec(sql) }))),
    close: () => lite.close(),
  };
}

/** A hosted PostgreSQL. */
export async function hosted(url: string): Promise<Db> {
  const { Pool } = await import('pg');
  const pool = new Pool({ connectionString: url, max: 10 });
  const once = async <T>(work: (db: Db) => Promise<T>): Promise<T> => {
    const one = await pool.connect();
    let broken = false;
    try {
      await one.query('begin');
      const out = await work(inside({ query: (sql, values) => one.query(sql, values), script: (sql) => one.query(sql) }));
      await one.query('commit');
      return out;
    } catch (e) {
      await one.query('rollback').catch(() => (broken = true));
      throw e;
    } finally {
      one.release(broken);
    }
  };
  return {
    ...inside({ query: (sql, values) => pool.query(sql, values), script: (sql) => pool.query(sql) }),
    async tx(work) {
      for (let again = 3; ; again--) {
        try {
          return await once(work);
        } catch (e) {
          // Two people waiting on each other: the database stops one of them, and it's safe to start that one over.
          if (again && ['40P01', '40001'].includes((e as { code?: string }).code ?? '')) continue;
          throw e;
        }
      }
    },
    close: () => pool.end(),
  };
}

export async function migrate(db: Db) {
  await db.tx(async (t) => {
    // Two copies of the app can start together. The second waits here, then finds nothing to do.
    await t.query('select pg_advisory_xact_lock(74201)');
    await t.script('create table if not exists migrations (id integer primary key, at timestamptz not null default now())');
    const done = new Set((await t.query<{ id: number }>('select id from migrations')).map((m) => m.id));
    for (const step of steps) {
      if (done.has(step.id)) continue;
      await t.script(step.sql);
      await t.query('insert into migrations (id) values ($1)', [step.id]);
    }
  });
}

export const dataFolder = () => path.resolve(/*turbopackIgnore: true*/ process.env.PAYMENOW_DATA || path.join(/*turbopackIgnore: true*/ process.cwd(), '.data'));

const running = (pid: number) => {
  try {
    process.kill(pid, 0);
    return true;
  } catch (e) {
    return (e as NodeJS.ErrnoException).code === 'EPERM';
  }
};

const freshFor = 30_000;

/**
 * Two programs writing to one folder would ruin it, so the second one is turned away.
 * The first keeps touching its note. If it's stopped by force the note goes stale, because its process number can be given to another program.
 */
export function claim(folder: string) {
  const note = path.join(folder, 'in-use');
  if (existsSync(note)) {
    const pid = Number(readFileSync(note, 'utf8'));
    const fresh = Date.now() - statSync(note).mtimeMs < freshFor;
    if (pid && pid !== process.pid && fresh && running(pid)) throw new Error(`Another copy of the app (process ${pid}) is using the database in ${folder}. Stop it first, or set PAYMENOW_DATA to a different folder.`);
  }
  const mark = () => writeFileSync(note, String(process.pid));
  mark();
  const timer = setInterval(() => {
    try {
      mark();
    } catch {
      // Missing one is fine. The next is five seconds away.
    }
  }, 5_000);
  timer.unref();
  process.once('exit', () => rmSync(note, { force: true }));
  return () => clearInterval(timer);
}

/** Test money and real money never share a database, because then every balance would be partly made up. */
export async function oneKindOfMoney(db: Db) {
  if (!process.env.PAYMENOW_PAY?.trim()) return;
  const live = /^(?:sk|rk)_live_/.test(process.env.STRIPE_SECRET_KEY?.trim() ?? '');
  const [odd] = await db.query(`select 1 from payments where state = 'paid' and (company = 'stripe-live') <> $1 limit 1`, [live]);
  if (odd && live) throw new Error('This database has test payments in it, so it can’t be used with real money. Start with an empty one.');
  if (odd && !live && process.env.DATABASE_URL) throw new Error('This database has other payments in it, so it can’t be used with a test key. Use a separate one for testing.');
}

/** Starts from the empty database the build made, if there is one. Copied to one side first, so a copy that's cut short is never used. */
export function startFrom(ready: string, to: string) {
  if (existsSync(to) || !existsSync(ready)) return;
  const half = `${to}-copying`;
  rmSync(half, { recursive: true, force: true });
  cpSync(ready, half, { recursive: true });
  renameSync(half, to);
}

async function open(): Promise<Db> {
  const url = process.env.DATABASE_URL;
  if (!url && process.env.NODE_ENV === 'production' && process.env.PAYMENOW_DEMO !== 'on') throw new Error('Set DATABASE_URL to the hosted PostgreSQL database.');
  let db: Db;
  if (url) db = await hosted(url);
  else {
    const folder = dataFolder();
    mkdirSync(folder, { recursive: true });
    claim(folder);
    const home = path.join(folder, 'postgres');
    startFrom(path.join(/*turbopackIgnore: true*/ process.cwd(), '.ready-db'), home);
    db = await embedded(home);
  }
  await migrate(db);
  await oneKindOfMoney(db);
  return db;
}

// Kept on globalThis because the dev server loads this file again after every edit.
const shared = globalThis as { paymenowDb?: Promise<Db> };

export function getDb(): Promise<Db> {
  shared.paymenowDb ??= open().catch((e) => {
    shared.paymenowDb = undefined;
    throw e;
  });
  return shared.paymenowDb;
}
