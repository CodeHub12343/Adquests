import { addWorkingDays } from '@/lib/dates';
import type { Cents } from '@/lib/money';
import type { Db } from '../db';
import { isId, Refused } from '../refused';
import { CompanySaid, type PayCompany, type Way } from './company';

/**
 * SAMPLE: a payment company that lives in our own database, so everything can be tried without real money. It's sped up,
 * and `/practice` is where you play its part. It only exists on this computer.
 */

type Row = { id: string; kind: 'in' | 'back' | 'out' | 'undo' | 'question'; ref: string; amount: number; paid_by: Way; state: string; fee: number; last4: string | null; why: string | null; at: Date; ends_at: Date | null; back_to: string | null };
const columns = 'id, kind, ref, amount::float8 as amount, paid_by, state, fee::float8 as fee, last4, why, at, ends_at, back_to';

/** An account ending like this one always says no, to show what that looks like. */
export const refusingAccount = '0000';
const seconds = (from: Date, n: number) => new Date(from.getTime() + n * 1000);
const bankTakes = 8;
const refundTakes = 7 * 86_400;

/** About what a real one charges, so the numbers feel right. */
export const practiceFee = (amount: Cents, by: Way) => (by === 'card' ? Math.round(amount * 0.029) + 30 : Math.min(500, Math.round(amount * 0.008)));

const endsAt = (at: Date, kind: Way, refused: boolean) => (refused ? seconds(at, 6) : kind === 'card' ? seconds(at, 51) : addWorkingDays(at, 3));

/** Anything whose time has come is finished, unless someone on the practice page got there first. */
const settled = (r: Row, now: Date) => {
  if (r.state !== 'coming' || !r.ends_at || r.ends_at > now) return r.state;
  return r.kind === 'back' ? 'done' : r.kind === 'out' && r.last4 === refusingAccount ? 'failed' : 'paid';
};

export function practice(db: Db, now: Date): PayCompany {
  const find = async (id: string) => {
    const [row] = await db.query<Row>(`select ${columns} from practice_pay where id = $1`, [id]);
    if (!row) throw new CompanySaid('later', `The practice company doesn’t know ${id}`);
    return row;
  };
  const add = (r: Pick<Row, 'id' | 'kind' | 'ref' | 'amount' | 'state'> & Partial<Row>) =>
    db.query('insert into practice_pay (id, kind, ref, amount, paid_by, state, fee, last4, at, ends_at, back_to) values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11) on conflict (id) do nothing', [r.id, r.kind, r.ref, r.amount, r.paid_by ?? 'bank', r.state, r.fee ?? 0, r.last4 ?? null, r.at ?? now, r.ends_at ?? null, r.back_to ?? null]);

  return {
    name: 'practice',
    shown: 'the practice payment company',
    acted: true,
    settles: 9,
    async startIn({ ref, amount, by, business, back }) {
      await add({ id: `in:${ref}`, kind: 'in', ref, amount, paid_by: by, state: 'open', back_to: back });
      return { id: `in:${ref}`, url: `/practice/pay/${ref}`, customer: `customer:${business.id}` };
    },
    async charge({ ref, amount }) {
      await add({ id: `in:${ref}`, kind: 'in', ref, amount, paid_by: 'card', state: 'paid', fee: practiceFee(amount, 'card'), last4: '4242' });
      return { id: `in:${ref}` };
    },
    async seeIn(id) {
      const r = await find(id);
      if (r.state === 'open' && r.at < seconds(now, -86_400)) return { state: 'failed', why: 'The payment page was left open too long.' };
      const state = settled(r, now);
      if (state === 'open' || state === 'coming') return { state };
      if (state === 'failed') return { state, why: r.why ?? 'The bank said no.' };
      return { state: 'paid', charge: r.id, amount: r.amount, fee: r.fee, last4: r.last4, ...(r.ends_at && r.ends_at <= now && { at: r.ends_at }), ...(r.paid_by === 'card' && { card: 'card' }) };
    },
    async startBack({ ref, charge, amount }) {
      const r = await find(charge);
      await add({ id: `back:${ref}`, kind: 'back', ref, amount, paid_by: r.paid_by, state: 'coming', ends_at: seconds(now, refundTakes) });
      return { id: `back:${ref}` };
    },
    async seeBack(id) {
      const r = await find(id);
      const state = settled(r, now);
      return state === 'failed' ? { state, why: r.why ?? 'The bank said no.' } : { state: state === 'done' ? 'done' : 'coming' };
    },
    async seeQuestion(id) {
      const r = await find(id);
      return { charge: r.ref, amount: r.amount, fee: r.fee, state: r.state as 'open' | 'won' | 'lost', taken: true };
    },
    // People give their bank and ID on our own pages here, so there's nothing to open.
    openPayee: async ({ ref }) => ({ account: `account:${ref}` }),
    payeePage: async (_account, back) => ({ url: back }),
    seePayee: async () => ({ ready: true, places: [] }),
    async startOut({ ref, amount, to, at }) {
      await add({ id: `out:${ref}`, kind: 'out', ref, amount, paid_by: to.kind, state: 'coming', last4: to.last4, at, ends_at: endsAt(at, to.kind, to.last4 === refusingAccount) });
      return { moved: `move:${ref}`, id: `out:${ref}` };
    },
    async seeOut(id) {
      const r = await find(id);
      const state = settled(r, now);
      if (state === 'coming') return { state: 'moving' };
      const at = r.ends_at ?? now;
      return state === 'paid' ? { state: 'arrived', at } : { state: 'returned', at, why: r.why ?? 'The account number didn’t match.' };
    },
    async undoOut({ ref, amount }) {
      await add({ id: `undo:${ref}`, kind: 'undo', ref, amount, state: 'done' });
      return { id: `undo:${ref}` };
    },
    async seen(since) {
      const rows = await db.query<Row>(`select ${columns} from practice_pay where at >= $1 order by line`, [since]);
      return rows
        .filter((r) => r.kind !== 'question' && !(r.kind === 'in' && settled(r, now) !== 'paid'))
        .map((r) => ({ id: r.kind === 'out' ? `move:${r.ref}` : r.id, kind: r.kind as 'in', amount: r.amount, at: r.at }));
    },
    questions: async (since) => (await db.query<{ id: string }>(`select id from practice_pay where kind = 'question' and at >= $1`, [since])).map((q) => q.id),
    read: () => {
      throw new Error('The practice company never writes to us');
    },
  };
}

export type PracticeItem = { id: string; kind: Row['kind']; name: string; amount: Cents; by: Way; state: string; at: string };

/** What the practice page shows: the latest things that went through it, newest first. */
export async function practiceItems(db: Db, now: Date): Promise<PracticeItem[]> {
  const rows = await db.query<Row & { name: string }>(
    `select x.id, x.kind, x.amount::float8 as amount, x.paid_by, x.state, x.at, x.ends_at, x.last4, coalesce(b.name, f.name, q.name, u.name, 'Someone') as name from practice_pay x
     left join payments p on x.kind = 'in' and p.id = x.ref left join businesses b on b.id = p.business_id
     left join refunds r on x.kind = 'back' and r.id = x.ref left join payments rp on rp.id = r.payment left join businesses f on f.id = rp.business_id
     left join payments qp on x.kind = 'question' and qp.charge = x.ref left join businesses q on q.id = qp.business_id
     left join withdrawals w on x.kind = 'out' and w.id::text = x.ref left join profiles u on u.user_id = w.user_id
     where x.kind <> 'undo' and x.state <> 'open' or x.kind = 'question' order by x.at desc, x.line desc limit 40`,
  );
  return rows.map((r) => ({ id: r.id, kind: r.kind, name: r.name, amount: r.amount, by: r.paid_by, state: settled(r, now), at: r.at.toISOString() }));
}

export type PracticePayment = { id: string; name: string; amount: Cents; by: Way; state: string; back: string };
export async function practicePayment(db: Db, ref: string): Promise<PracticePayment | null> {
  if (!isId(ref)) return null;
  const [r] = await db.query<Row & { name: string }>(`select x.id, x.amount::float8 as amount, x.paid_by, x.state, x.back_to, b.name from practice_pay x join payments p on p.id = x.ref join businesses b on b.id = p.business_id where x.kind = 'in' and x.ref = $1`, [ref]);
  return r ? { id: ref, name: r.name, amount: r.amount, by: r.paid_by, state: r.state, back: r.back_to ?? '/business/wallet' } : null;
}

export const practiceMoves = ['pay', 'refuse', 'finish', 'fail', 'question', 'win', 'lose'] as const;
export type PracticeMove = (typeof practiceMoves)[number];

/** Plays the payment company's part. Anything that doesn't fit where the money is now is turned down. */
export async function playPractice(db: Db, id: string, move: PracticeMove, now: Date) {
  const [r] = await db.query<Row>(`select ${columns} from practice_pay where id = $1 for update`, [id]);
  const stop = () => new Refused(409, 'That can’t happen to it now.');
  if (!r) throw stop();
  const set = (state: string, more: Partial<Pick<Row, 'fee' | 'last4' | 'why' | 'ends_at'>> = {}) => {
    const next = { ...r, ...more };
    return db.query('update practice_pay set state = $2, fee = $3, last4 = $4, why = $5, ends_at = $6 where id = $1', [id, state, next.fee, next.last4, next.why, next.ends_at]);
  };
  const late = r.ends_at !== null && r.ends_at <= now;
  if (r.kind === 'in' && r.state === 'open') {
    const [fee, last4] = [practiceFee(r.amount, r.paid_by), r.paid_by === 'card' ? '4242' : '6789'];
    if (move === 'pay') return r.paid_by === 'card' ? set('paid', { fee, last4 }) : set('coming', { fee, last4, ends_at: seconds(now, bankTakes) });
    if (move === 'refuse') return set('failed', { why: r.paid_by === 'card' ? 'The card was turned down.' : 'The bank said no.' });
    throw stop();
  }
  if (r.state === 'coming' && !late && r.kind !== 'question') {
    if (move === 'finish') return set({ in: 'paid', back: 'done', out: 'paid' }[r.kind as 'in']!, { ends_at: now });
    if (move === 'fail') return set('failed', { ends_at: now, why: { in: 'There wasn’t enough in the bank account.', back: 'The card has been closed.', out: 'The account number didn’t match.' }[r.kind as 'in'] });
  }
  if (r.kind === 'in' && move === 'question' && (r.state === 'paid' || (r.state === 'coming' && late))) {
    const [known] = await db.query('select 1 from practice_pay where id = $1', [`question:${r.ref}`]);
    if (known) throw stop();
    return db.query(`insert into practice_pay (id, kind, ref, amount, paid_by, state, fee, at) values ($1, 'question', $2, $3, $4, 'open', 1500, $5)`, [`question:${r.ref}`, r.id, r.amount, r.paid_by, now]);
  }
  if (r.kind === 'question' && r.state === 'open' && (move === 'win' || move === 'lose')) return set(move === 'win' ? 'won' : 'lost');
  throw stop();
}
