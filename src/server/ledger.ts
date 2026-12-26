import type { Pot } from '@/features/admin/types';
import type { Cents } from '@/lib/money';
import type { Db } from './db';
import { Refused } from './refused';

export type AccountPot = Pot | 'outside';
/** An account by what it's for. It's opened the first time money goes in. */
export type Place = { pot: AccountPot; key: string; name: string };
export type Posting = { key: string; at: Date; name: string; why: string; moves: { place: Place | { account: number }; amount: Cents }[] };

/** The world beyond our bank account. Its balance below zero is everything that came in and hasn't gone out. */
export const outside = (key: string, name: string): Place => ({ pot: 'outside', key: `outside:${key}`, name });
export const ours: Place = { pot: 'ours', key: 'ours', name: 'Us' };

async function accountFor(db: Db, place: Place): Promise<number> {
  const find = async () => (await db.query<{ id: number }>('select id::int as id from money_accounts where key = $1 and closed_at is null', [place.key]))[0]?.id;
  const known = await find();
  if (known !== undefined) return known;
  // Two people can need the same new account at once. One of them makes it, and both use it.
  await db.query('insert into money_accounts (pot, key, name) values ($1, $2, $3) on conflict (key) where closed_at is null do nothing', [place.pot, place.key, place.name]);
  return (await find())!;
}

const pgCode = (e: unknown) => (e as { code?: string }).code;
const constraint = (e: unknown) => (e as { constraint?: string }).constraint;

/**
 * The only way money moves. Says whether this was the first time: the same key does nothing the second time.
 * It has to run inside `db.tx`, with whatever caused it, so they're saved together or not at all.
 */
export async function post(db: Db, { key, at, name, why, moves }: Posting): Promise<boolean> {
  const real = moves.filter((m) => m.amount !== 0);
  if (!real.length) return false;
  if (real.some((m) => !Number.isSafeInteger(m.amount)) || real.reduce((t, m) => t + m.amount, 0) !== 0) throw new Error(`${name} doesn’t add up to zero`);
  const [entry] = await db.query<{ id: number }>('insert into journal (key, at, name, why) values ($1, $2, $3, $4) on conflict (key) do nothing returning id::int as id', [key, at, name, why]);
  if (!entry) return false;
  const byAccount = new Map<number, Cents>();
  for (const { place, amount } of real) {
    const account = 'account' in place ? place.account : await accountFor(db, place);
    byAccount.set(account, (byAccount.get(account) ?? 0) + amount);
  }
  try {
    // Always in the same order, so two entries that share accounts wait for each other instead of getting stuck.
    for (const [account, amount] of [...byAccount].filter(([, a]) => a !== 0).sort(([x], [y]) => x - y)) await db.query('insert into journal_moves (entry, account, amount) values ($1, $2, $3)', [entry.id, account, amount]);
  } catch (e) {
    if (pgCode(e) === '23514' && constraint(e) === 'never_below_zero') throw new Refused(409, 'There isn’t enough money there for that.', 'short');
    throw e;
  }
  return true;
}

export async function balanceAt(db: Db, key: string): Promise<Cents> {
  const [a] = await db.query<{ balance: string }>('select balance::text as balance from money_accounts where key = $1 and closed_at is null', [key]);
  return Number(a?.balance ?? 0);
}

/** SAMPLE: empties the accounts whose keys start like this and closes them, so a sample can begin again. The old entries stay. */
export async function closeAccounts(db: Db, starts: string[], name: string, now: Date) {
  const open = await db.query<{ id: number; balance: string; pot: AccountPot }>('select id::int as id, balance::text as balance, pot from money_accounts where closed_at is null and exists (select 1 from unnest($1::text[]) s where starts_with(key, s)) order by id for update', [starts]);
  const full = open.filter((a) => a.balance !== '0');
  if (full.length)
    await post(db, {
      key: `clear:${crypto.randomUUID()}`,
      at: now,
      name: `Cleared ${name}`,
      why: 'A sample was started again, so its old money was taken out.',
      moves: [...full.map((a) => ({ place: { account: a.id }, amount: -Number(a.balance) })), { place: outside('samples', 'Sample money'), amount: full.reduce((t, a) => t + Number(a.balance), 0) }],
    });
  await db.query('update money_accounts set closed_at = $2 where id = any($1::bigint[])', [open.map((a) => a.id), now]);
}

export type Fault = { what: 'balance' | 'entry' | 'total'; id: number; off: number };

/** Adds everything up again from the moves alone and lists whatever doesn't match. It should always be empty. */
export async function reconcile(db: Db): Promise<Fault[]> {
  const balances = await db.query<{ id: number; off: string }>(
    'select a.id::int as id, (a.balance - coalesce(sum(m.amount), 0))::text as off from money_accounts a left join journal_moves m on m.account = a.id group by a.id having a.balance <> coalesce(sum(m.amount), 0)',
  );
  const entries = await db.query<{ id: number; off: string }>('select entry::int as id, sum(amount)::text as off from journal_moves group by entry having sum(amount) <> 0');
  const [total] = await db.query<{ off: string }>('select coalesce(sum(balance), 0)::text as off from money_accounts');
  return [
    ...balances.map((b) => ({ what: 'balance' as const, id: b.id, off: Number(b.off) })),
    ...entries.map((e) => ({ what: 'entry' as const, id: e.id, off: Number(e.off) })),
    ...(total!.off === '0' ? [] : [{ what: 'total' as const, id: 0, off: Number(total!.off) }]),
  ];
}
