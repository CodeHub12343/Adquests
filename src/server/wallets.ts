import { balanceOf, closeOut, hasWithdrawn, requestProblem, usableAccounts, type Account, type Entry, type Wallet, type Withdrawal, type About } from '@/features/wallet/ledger';
import { formatMoney } from '@/lib/money';
import type { Db } from './db';
import { post, type Place, type Posting } from './ledger';
import { payCompany } from './pay/company';
import { lockProgress } from './progress';
import { rulesToday } from './records';
import { isId, Refused, text, type Body } from './refused';

const nameOf = async (db: Db, userId: string) => (await db.query<{ name: string }>('select name from profiles where user_id = $1', [userId]))[0]?.name ?? 'Someone';

// The books are never edited, so entries don't say who. Only an account carries a name, and that can be taken off it.
export const walletAt = async (db: Db, userId: string): Promise<Place> => ({ pot: 'wallets', key: `person:${userId}:wallet`, name: `${await nameOf(db, userId)}’s wallet` });
export const leavingAt = async (db: Db, userId: string): Promise<Place> => ({ pot: 'wallets', key: `person:${userId}:leaving`, name: `${await nameOf(db, userId)}’s money on its way out` });
export const bankAt = async (db: Db, userId: string): Promise<Place> => ({ pot: 'outside', key: `person:${userId}:bank`, name: `${await nameOf(db, userId)}’s bank or card` });

type WithdrawalRow = { id: string; user_id: string; amount: number; payee: string; kind: Account['kind']; last4: string; asked_at: Date; checked_at: Date | null; sent_at: Date | null; arrived_at: Date | null; returned_at: Date | null; why: string | null; closing: boolean; held: boolean };
const withdrawalRows = `select w.id, w.user_id, w.amount::float8 as amount, w.payee, p.kind, p.last4, w.asked_at, w.checked_at, w.sent_at, w.arrived_at, w.returned_at, w.why, w.closing, (w.held or u.payouts_paused or u.id_wanted_at is not null) as held
  from withdrawals w join payees p on p.id = w.payee join users u on u.id = w.user_id`;

const asWithdrawal = (w: WithdrawalRow): Withdrawal => ({
  id: w.id,
  amount: w.amount,
  to: { id: w.payee, kind: w.kind, last4: w.last4 },
  askedAt: w.asked_at.toISOString(),
  ...(w.checked_at && { checkedAt: w.checked_at.toISOString() }),
  ...(w.sent_at && { sentAt: w.sent_at.toISOString() }),
  ...(w.arrived_at && { arrivedAt: w.arrived_at.toISOString() }),
  ...(w.returned_at && { returnedAt: w.returned_at.toISOString(), ...(w.why && { why: w.why }) }),
  ...(w.closing && { closing: true }),
  ...(w.held && !w.sent_at && !w.returned_at && { held: true as const }),
});

export async function loadWallet(db: Db, userId: string): Promise<Wallet> {
  const entries = await db.query<{ id: string; amount: number; at: Date; ad: string | null; step: string | null; about: About | null; friend: string | null; fix: string | null; checking: boolean }>('select id, amount::float8 as amount, at, ad, step, about, friend, fix, checking from rewards where user_id = $1 order by line', [userId]);
  const withdrawals = await db.query<WithdrawalRow>(`${withdrawalRows} where w.user_id = $1 order by w.line`, [userId]);
  return {
    entries: entries.map((e): Entry => ({ id: e.id, amount: e.amount, at: e.at.toISOString(), from: e.fix ? { fix: e.fix } : e.friend ? { friend: e.friend } : { ad: e.ad!, step: e.step!, ...(e.about && { about: e.about }) }, ...(e.checking && { checking: true }) })),
    withdrawals: withdrawals.map(asWithdrawal),
    accounts: await db.query<Account>('select id, kind, last4 from payees where user_id = $1 and company = $2 and gone_at is null order by line', [userId, payCompany(db, new Date())?.name ?? 'nobody']),
  };
}

const notYet = () => new Refused(503, 'Withdrawals aren’t open yet. Your money’s safe in your wallet.');

/** SAMPLE: with the practice company, people type a made-up number on our own page. We only ever see its last four digits. */
export async function addPayee(db: Db, userId: string, body: Body): Promise<Account> {
  if (!payCompany(db, new Date())?.acted) throw notYet();
  await lockProgress(db, userId);
  const last4 = text(body.last4, 4);
  if (!/^\d{4}$/.test(last4) || !isId(body.id)) throw new Refused(400, 'That account number doesn’t look right.');
  const [{ n } = { n: 0 }] = await db.query<{ n: number }>('select count(*)::int as n from payees where user_id = $1', [userId]);
  if (n >= 10) throw new Refused(400, 'That’s as many accounts as you can have.');
  await db.query(`insert into payees (id, user_id, kind, last4) values ($1, $2, 'bank', $3) on conflict (id) do nothing`, [body.id, userId, last4]);
  return { id: body.id, kind: 'bank', last4 };
}

async function insert(db: Db, userId: string, w: Withdrawal, now: Date) {
  await db.query('insert into withdrawals (id, user_id, amount, payee, asked_at, closing) values ($1, $2, $3, $4, $5, $6)', [w.id, userId, w.amount, w.to.id, now, !!w.closing]);
  await post(db, { key: `asked:${w.id}`, at: now, name: `${formatMoney(w.amount)} asked for`, why: w.closing ? 'They closed their account, so it’s paid out even under the usual minimum.' : 'It leaves the wallet now, so it can’t be spent twice.', moves: [{ place: await walletAt(db, userId), amount: -w.amount }, { place: await leavingAt(db, userId), amount: w.amount }] });
}

/** Takes money out, once for each id, however many times it's asked. The same rules as the screen, but here they count. */
export async function askToWithdraw(db: Db, userId: string, body: Body, now: Date) {
  const company = payCompany(db, now);
  if (!company) throw notYet();
  if (!isId(body.id)) throw new Refused(400, 'We couldn’t read that.');
  const progress = await lockProgress(db, userId);
  const [known] = await db.query<{ user_id: string }>('select user_id from withdrawals where id = $1', [body.id]);
  if (known?.user_id === userId) return;
  if (known) throw new Refused(409, 'That didn’t work. Start again from your wallet.');
  const wallet = await loadWallet(db, userId);
  const { terms } = await rulesToday(db, now);
  const amount = body.amount as number;
  const problem = requestProblem(wallet, { amount }, terms);
  if (problem) throw new Refused(409, problem === 'too much' ? 'That’s more than you have.' : `The least you can take out is ${formatMoney(hasWithdrawn(wallet) ? terms.later : terms.first)}.`);
  if (!progress.idChecked) throw new Refused(409, 'We need to check your ID first.', 'id');
  const to = usableAccounts(wallet).find((a) => a.id === body.to);
  if (!to) throw new Refused(409, 'Pick somewhere to send it first.');
  // The company can change its mind about someone long after their first withdrawal.
  if (!company.acted && !(await db.query('select 1 from pay_accounts where user_id = $1 and company = $2 and ready', [userId, company.name])).length) throw new Refused(409, `${company.shown} needs something more from you first.`, 'id');
  await insert(db, userId, { id: body.id, amount, to, askedAt: now.toISOString() }, now);
}

/** Pays out everything when an account closes. With nowhere to send it, the money waits in the wallet. */
export async function payOutOnClosing(db: Db, userId: string, now: Date) {
  await lockProgress(db, userId);
  const wallet = await loadWallet(db, userId);
  const last = closeOut(wallet, crypto.randomUUID(), now).withdrawals.at(-1);
  if (last && last.id !== wallet.withdrawals.at(-1)?.id && payCompany(db, now)) await insert(db, userId, last, now);
}

export const sentPosting = async (db: Db, w: { id: string; user_id: string; amount: number }, now: Date): Promise<Posting> => ({
  key: `sent:${w.id}`,
  at: now,
  name: `${formatMoney(w.amount)} taken out`,
  why: 'Sent to their bank or card.',
  moves: [{ place: await leavingAt(db, w.user_id), amount: -w.amount }, { place: await bankAt(db, w.user_id), amount: w.amount }],
});

/** For checks: what the wallet screen says and what the books say have to be the same number. */
export const walletBalance = async (db: Db, userId: string) => balanceOf(await loadWallet(db, userId));
