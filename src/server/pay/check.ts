import { reconcile } from '../ledger';
import { sum, type Cents } from '@/lib/money';
import type { MoneyFault, MoneyReport } from '@/features/admin/types';
import type { Db } from '../db';
import { payCompany, type PayCompany, type Seen } from './company';
import { lookAtQuestion } from './incoming';

type Ours = { id: string; kind: Seen['kind']; amount: number; at: Date; gone: boolean };
/** Everything we think has moved through the company, by its own names for things. A refund that failed is `gone`: it may still be in their list, but needn't be. */
const ours = `select * from (
  select charge as id, 'in' as kind, amount::float8 as amount, paid_at as at, false as gone from payments where company = $1 and charge is not null
  union all select r.theirs, 'back', r.amount::float8, r.made_at, r.state = 'failed' from refunds r join payments p on p.id = r.payment where p.company = $1 and r.theirs is not null
  union all select w.moved, 'out', w.amount::float8, coalesce(w.sent_at, w.sending_at), false from withdrawals w join payees y on y.id = w.payee where y.company = $1 and w.moved is not null
  union all select w.undone, 'undo', w.amount::float8, w.returned_at, false from withdrawals w join payees y on y.id = w.payee where y.company = $1 and w.undone is not null and w.undone <> 'never left'
) x`;

const day = 86_400_000;
/** How long something may take to show up in the company's own list before we worry. */
const settling = 3_600_000;
const mostFaults = 100;

/** Compares the company's list with ours, both ways round, then adds up our own books again. It never fixes anything by itself. */
export async function checkMoney(db: Db, company: PayCompany, now: Date): Promise<MoneyFault[]> {
  const [last] = await db.query<{ at: Date }>('select at from money_checks where company = $1 order by id desc limit 1', [company.name]);
  // Further back than last time, so something slow to appear is still checked.
  const since = new Date((last?.at.getTime() ?? now.getTime() - 30 * day) - 3 * day);
  for (const id of await company.questions(since)) await lookAtQuestion(db, company, id, now).catch(console.error);
  const theirs = (await company.seen(new Date(since.getTime() - 7 * day))).filter((s) => s.kind !== 'other');
  const known = new Map((await db.query<Ours>(`${ours} where id = any($2::text[])`, [company.name, theirs.map((s) => s.id)])).map((o) => [o.id, o]));
  const seen = new Set(theirs.map((s) => s.id));
  const recent = await db.query<Ours>(`${ours} where at >= $2 and at <= $3`, [company.name, since, new Date(now.getTime() - settling)]);
  const faults: MoneyFault[] = [
    ...theirs.filter((s) => !known.has(s.id) && s.at.getTime() < now.getTime() - settling).map((s) => ({ what: 'unknown' as const, id: s.id, kind: s.kind, amount: s.amount })),
    ...theirs.flatMap((s) => (known.has(s.id) && known.get(s.id)!.amount !== s.amount ? [{ what: 'amount' as const, id: s.id, kind: s.kind, amount: s.amount, ours: known.get(s.id)!.amount }] : [])),
    ...recent.filter((o) => !o.gone && !seen.has(o.id)).map((o) => ({ what: 'missing' as const, id: o.id, kind: o.kind, amount: o.amount })),
    ...(await reconcile(db)).map((f) => ({ what: 'books' as const, id: `${f.what} ${f.id}`, kind: 'other' as const, amount: Math.abs(f.off) })),
  ];
  await db.query('insert into money_checks (at, company, since, seen, faults) values ($1, $2, $3, $4, $5::jsonb)', [now, company.name, since, theirs.length, JSON.stringify(faults.slice(0, mostFaults))]);
  return faults;
}

export async function checkIfDue(db: Db, company: PayCompany, now: Date) {
  const [last] = await db.query('select 1 from money_checks where company = $1 and at > $2 limit 1', [company.name, new Date(now.getTime() - day)]);
  if (!last) await checkMoney(db, company, now);
}

/** What staff see about the payment company on the Books page. */
export async function moneyReport(db: Db, now: Date): Promise<MoneyReport> {
  const company = payCompany(db, now);
  if (!company) return { company: null, acted: false, charges: 0, checked: null, asked: [], owed: 0 };
  const [last] = await db.query<{ at: Date; seen: number; faults: MoneyFault[] }>('select at, seen, faults from money_checks where company = $1 order by id desc limit 1', [company.name]);
  const [paid] = await db.query<{ fees: number }>('select coalesce(sum(fee), 0)::float8 as fees from payments where company = $1', [company.name]);
  const asked = await db.query<{ id: string; business: string; amount: number; taken: number; at: Date }>(
    `select q.id, b.name as business, q.amount::float8 as amount, q.taken::float8 as taken, q.at from questioned q join payments p on p.id = q.payment join businesses b on b.id = p.business_id where p.company = $1 and q.state = 'open' order by q.at desc limit 50`,
    [company.name],
  );
  const owed: { amount: Cents }[] = await db.query(`select (-balance)::float8 as amount from money_accounts where key like 'outside:owed:%' and closed_at is null and balance < 0`);
  return {
    company: company.shown,
    acted: company.acted,
    charges: paid!.fees,
    checked: last ? { at: last.at.toISOString(), seen: last.seen, faults: last.faults } : null,
    asked: asked.map((a) => ({ ...a, at: a.at.toISOString() })),
    owed: sum(owed.map((o) => o.amount)),
  };
}
