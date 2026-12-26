import { firstRules, rulesOn, termsOf } from '@/features/admin/rules';
import { sampleAdmin } from '@/features/admin/sample';
import type { Admin, Line } from '@/features/admin/types';
import type { Cents } from '@/lib/money';
import type { Db } from './db';
import { isDemo } from './demo';
import { peopleNow, type SignUpRules } from './people';

/** The part kept in one place. Staff, the log, real people, real businesses and what the AI does have tables of their own. */
export type Records = Omit<Admin, 'staff' | 'log' | 'answers' | 'aiUse'>;

/** The most the AI can spend in a month on a hosted copy, until the owner picks a number. */
const firstCap: Cents = 5_000;

/** What a new, real admin center starts with: nothing waiting and nothing in the books. */
const blank = (now: Date): Records => ({
  made: now.toISOString(),
  given: {},
  people: [],
  applicants: [],
  clients: [],
  ids: [],
  messages: [],
  ads: [],
  live: [],
  asked: [],
  opening: { unused: 0, campaigns: 0, wallets: 0, ours: 0, sorting: 0 },
  entries: [],
  nameless: { amount: 0, at: now.toISOString(), note: '' },
  payouts: [],
  cases: [],
  disputes: [],
  rules: firstRules,
  proposals: [],
  off: {},
  ai: { off: {}, sure: {}, cap: firstCap, spent: 0 },
});

export const digits = (text: string) => text.replace(/\D/g, '');
const samplePhone = '15550100100';

export const addLine = (db: Db, book: number, l: Line) => db.query('insert into activity_log (id, book, at, who, did, why, about) values ($1, $2, $3, $4, $5, $6, $7)', [l.id, book, l.at, l.who, l.did, l.why, l.about]);

/** SAMPLE: starts a new book with a fresh morning in it. The old book stays in the log, because nothing there can be removed. */
export async function sampleMorning(db: Db, now: Date) {
  const { staff, log, answers: _answers, aiUse: _aiUse, ...records } = sampleAdmin(now);
  const [row] = await db.query<{ book: number }>(
    'insert into admin_records (id, data, changed_at) values (1, $1::jsonb, $2) on conflict (id) do update set data = excluded.data, book = admin_records.book + 1, changed_at = excluded.changed_at returning book',
    [JSON.stringify(records), now],
  );
  await db.query('update staff set left_at = $1 where left_at is null and not (id = any($2::text[]))', [now, staff.map((s) => s.id)]);
  for (const s of staff)
    await db.query('insert into staff (id, name, email, phone, role, art, made_at) values ($1, $2, $3, $4, $5, $6, $7) on conflict (id) do update set name = excluded.name, email = excluded.email, role = excluded.role, left_at = null', [s.id, s.name, s.email, samplePhone, s.role, s.art, now]);
  for (const l of log) await addLine(db, row!.book, { ...l, id: `${row!.book}-${l.id}` });
}

/** The first run: samples on this computer, or an empty center on a hosted one. */
export async function ready(db: Db, now: Date) {
  const [known] = await db.query('select 1 from admin_records');
  if (known) return firstOwner(db, now);
  await db.query('select pg_advisory_xact_lock(74202)');
  const [since] = await db.query('select 1 from admin_records');
  if (since) return;
  if (isDemo()) return sampleMorning(db, now);
  await db.query('insert into admin_records (id, data, changed_at) values (1, $1::jsonb, $2)', [JSON.stringify(blank(now)), now]);
  await firstOwner(db, now);
}

/** Someone has to be able to let the others in. This is read until an owner exists, so forgetting it the first time locks nobody out. */
async function firstOwner(db: Db, now: Date) {
  const { PAYMENOW_OWNER_NAME: name, PAYMENOW_OWNER_EMAIL: email, PAYMENOW_OWNER_PHONE: phone } = process.env;
  if (isDemo() || !name || !email || !phone) return;
  await db.query(
    `insert into staff (id, name, email, phone, role, art, made_at)
     select 'owner', $1, $2, $3, 'owner', 'moonGreen', $4 where not exists (select 1 from staff where role = 'owner' and left_at is null)
     on conflict do nothing`,
    [name, email.trim().toLowerCase(), digits(phone), now],
  );
}

/** What staff have agreed, and which of the big switches are off. */
export async function rulesToday(db: Db, now: Date) {
  const read = async () => (await db.query<{ data: Records }>('select data from admin_records where id = 1'))[0];
  let row = await read();
  if (!row) {
    await db.tx((t) => ready(t, now));
    row = (await read())!;
  }
  const admin = row.data as Admin;
  const rules = rulesOn(admin, now);
  return { rules, terms: termsOf(rules), off: admin.off, ai: admin.ai };
}

/** Who may join today. */
export async function signUpRules(db: Db, now: Date): Promise<SignUpRules> {
  const { rules, off } = await rulesToday(db, now);
  const full = rules.room !== null && (await peopleNow(db)) >= rules.room;
  return { open: !off.joining && !full, countries: rules.countries, age: rules.age, room: rules.room };
}
