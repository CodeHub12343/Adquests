import type { Account } from '@/features/wallet/ledger';
import type { Cents } from '@/lib/money';
import type { Db } from '../db';
import { isDemo } from '../demo';
import { practice } from './practice';
import { stripe } from './stripe';

export type Way = 'card' | 'bank';

/** Where a payment has got to. `charge` is what it's called once the money has been taken. */
export type In =
  | { state: 'open' }
  | { state: 'coming'; charge?: string }
  | { state: 'paid'; charge: string; amount: Cents; fee: Cents; at?: Date; last4: string | null; /** What to charge next time, if they said we may. */ card?: string }
  | { state: 'failed'; why: string };
export type Back = { state: 'coming' | 'done' } | { state: 'failed'; why: string };
export type Out = { state: 'moving' } | { state: 'arrived'; at: Date } | { state: 'returned'; at: Date; why: string };
export type Question = { charge: string; amount: Cents; fee: Cents; state: 'open' | 'won' | 'lost'; /** Some are only questions, and no money has been taken. */ taken: boolean };
/** Somewhere they can be paid. `print` is the same for everyone who uses the same account. */
export type PlaceToPay = Pick<Account, 'kind' | 'last4'> & { id: string; print: string | null };
export type Payee = { ready: boolean; places: PlaceToPay[] };
/** One line of the company's own records. */
export type Seen = { id: string; kind: 'in' | 'back' | 'out' | 'undo' | 'other'; amount: Cents; at: Date };
/** Something changed over there. It says what to look at, and never what happened: we always go and ask. */
export type Hint = { what: 'in'; id: string; theirs?: string } | { what: 'back' | 'question'; id: string } | { what: 'payee'; account: string } | { what: 'out'; id: string };

/**
 * Anyone who can take money in and send it out. Everything that moves money takes our own `ref`, and asking twice with
 * the same `ref` and `turn` does it once.
 */
export type PayCompany = {
  /** Kept on every record, so test money and real money can never be mixed up. */
  name: string;
  /** What people see. */
  shown: string;
  /** SAMPLE: it's ours and lives in the same database, so there's nothing to wait for. */
  acted: boolean;
  /** How long a withdrawal waits before it goes, in seconds, so it can still be stopped. */
  settles: number;
  startIn(q: { ref: string; amount: Cents; by: Way; business: { id: string; name: string; email: string }; customer: string | null; back: string }): Promise<{ id: string; url: string; customer: string }>;
  charge(q: { ref: string; amount: Cents; customer: string; card: string }): Promise<{ id: string }>;
  seeIn(id: string): Promise<In>;
  startBack(q: { ref: string; turn: number; charge: string; amount: Cents }): Promise<{ id: string }>;
  seeBack(id: string): Promise<Back>;
  seeQuestion(id: string): Promise<Question>;
  openPayee(q: { ref: string }): Promise<{ account: string }>;
  /** A page of theirs where someone gives their bank and ID, or changes them. */
  payeePage(account: string, back: string): Promise<{ url: string }>;
  seePayee(account: string): Promise<Payee>;
  startOut(q: { ref: string; turn: number; amount: Cents; to: Pick<Account, 'kind' | 'last4'>; account: string | null; place: string | null; at: Date }): Promise<{ moved: string; id: string }>;
  seeOut(id: string, account: string | null): Promise<Out>;
  /** Brings back money a bank refused, from the person's account there to ours. */
  undoOut(q: { ref: string; moved: string; amount: Cents }): Promise<{ id: string }>;
  seen(since: Date): Promise<Seen[]>;
  /** Payments a bank has asked about since then, in case a message got lost. */
  questions(since: Date): Promise<string[]>;
  /** Makes sure a message is really from them. Throws when it isn't. */
  read(raw: string, signature: string): Hint[];
};

/**
 * Why something didn't happen. `no` and `short` are certain: nothing moved. After `later` we can't tell, so the same
 * thing is asked again and never given up on by itself.
 */
export class CompanySaid extends Error {
  constructor(
    readonly kind: 'no' | 'short' | 'later',
    message: string,
    /** It left our account and came straight back, so both lines are in the company's list. */
    readonly trail?: { moved: string; undone: string },
  ) {
    super(message);
  }
}

let complained = false;
function complain(message: string): null {
  if (!complained) console.error(`Payments are closed. ${message}`);
  complained = true;
  return null;
}

/**
 * Who moves the money, or null when nobody does and everything about money coming in or going out stays shut.
 * With nothing set up, this computer gets a practice company. Real money needs two settings, so one mistake isn't enough.
 */
export function payCompany(db: Db, now: Date): PayCompany | null {
  const { PAYMENOW_PAY: who = '', STRIPE_SECRET_KEY: key = '', STRIPE_WEBHOOK_SECRET: secrets = '', PAYMENOW_PAY_LIVE: live = '', STRIPE_API_HOST: host } = process.env;
  if (!who.trim()) return isDemo() ? practice(db, now) : null;
  if (who.trim() !== 'stripe') return complain(`PAYMENOW_PAY is “${who}”, and we only know “stripe”.`);
  const kind = /^(?:sk|rk)_(test|live)_/.exec(key.trim())?.[1];
  if (!kind) return complain('STRIPE_SECRET_KEY is missing or isn’t a secret key.');
  if (kind === 'live' && (isDemo() || live.trim() !== 'on')) return complain('That key moves real money. Set PAYMENOW_PAY_LIVE=on on a hosted copy when you mean it.');
  return stripe({ key: key.trim(), live: kind === 'live', secrets: secrets.split(',').map((s) => s.trim()).filter(Boolean), ...(kind === 'test' && host && { host }) });
}
