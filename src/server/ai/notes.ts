import { createHash } from 'node:crypto';
import type { Db } from '../db';
import type { Got } from './ask';

export const basisOf = (...parts: unknown[]) => createHash('sha256').update(JSON.stringify(parts)).digest('hex').slice(0, 24);

/** Notes kept from earlier, whatever they were based on. */
export async function notes<T>(db: Db, keys: readonly string[]): Promise<Map<string, { data: T; basis: string; at: Date }>> {
  if (!keys.length) return new Map();
  const rows = await db.query<{ key: string; data: T; basis: string; made_at: Date }>('select key, data, basis, made_at from ai_notes where key = any($1::text[]) and data is not null', [keys]);
  return new Map(rows.map((r) => [r.key, { data: r.data, basis: r.basis, at: r.made_at }]));
}

/** Makes a note once for each thing it's based on. If two pages want it at the same time, one of them asks. A miss waits an hour. */
export async function makeNote<T>(db: Db, key: string, basis: string, now: Date, make: () => Promise<Got<T>>) {
  const [mine] = await db.query(
    `insert into ai_notes (key, wanted, tried_at) values ($1, $2, $3) on conflict (key) do update set wanted = excluded.wanted, tried_at = excluded.tried_at
     where ai_notes.basis is distinct from $2 and (ai_notes.wanted <> $2 or ai_notes.tried_at < $3::timestamptz - interval '1 hour') returning key`,
    [key, basis, now],
  );
  if (!mine) return;
  const got = await make();
  // Nothing was asked, so there's nothing to wait for once it's switched on or there's money again.
  if (!got.ok && got.why !== 'failed') await db.query(`update ai_notes set tried_at = 'epoch' where key = $1 and wanted = $2`, [key, basis]);
  if (got.ok) await db.query('update ai_notes set basis = $2, data = $3::jsonb, made_at = $4 where key = $1 and wanted = $2', [key, basis, JSON.stringify(got.data), now]);
}
