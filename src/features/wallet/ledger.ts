import type { ArtName } from '@/components/Art';
import { findAd, type MilestoneKind } from '@/data/ads';
import type { Terms } from '@/features/pricing/terms';
import { addWorkingDays } from '@/lib/dates';
import { sum, type Cents } from '@/lib/money';

/** A business's ad, kept with what it paid. Its steps are named after their kinds. */
export type About = { brand: string; art: ArtName; kinds: MilestoneKind[] };

/** One reward. It's written once and never edited. */
export type Entry = {
  /** Built from the session and the step, so the same reward can't be added twice. */
  id: string;
  amount: Cents;
  at: string;
  from: { ad: string; step: string; about?: About } | { friend: string } | { /** The entry in the books our team put right. It can take money away. */ fix: string };
  /** Still being looked at. It doesn't count towards the balance yet. */
  checking?: boolean;
};

/** Where money can be sent. Only the last four digits are ever kept here. */
export type Account = { id: string; kind: 'bank' | 'card'; last4: string };

/** Each step gets its time when it happens. A returned withdrawal goes back into the balance. */
export type Withdrawal = {
  id: string;
  amount: Cents;
  to: Account;
  askedAt: string;
  checkedAt?: string;
  sentAt?: string;
  arrivedAt?: string;
  returnedAt?: string;
  /** What the bank said, when it came back. */
  why?: string;
  /** One of our staff is looking at it before it goes. */
  held?: true;
  /** The last payment of an account that was closed. It can be under $100. */
  closing?: boolean;
};

export type Wallet = {
  entries: readonly Entry[];
  withdrawals: readonly Withdrawal[];
  accounts: readonly Account[];
};

/** The name, picture and steps of the ad a reward came from, whoever's ad it was. */
export function adOf({ ad, about }: { ad: string; about?: About }): { brand: string; art: ArtName; steps: { id: string; kind: MilestoneKind }[] } | undefined {
  if (about) return { ...about, steps: about.kinds.map((kind) => ({ id: kind, kind })) };
  const known = findAd(ad);
  return known && { brand: known.brand, art: known.art, steps: known.milestones };
}

export const emptyWallet: Wallet = { entries: [], withdrawals: [], accounts: [] };

/** The least someone can take out, the first time and after that. */
export type Limits = Pick<Terms, 'first' | 'later'>;

const total = (items: readonly { amount: Cents }[]) => sum(items.map((i) => i.amount));

export const earned = (entries: readonly Entry[]): Cents => total(entries.filter((e) => !e.checking));
export const beingChecked = ({ entries }: Wallet): Cents => total(entries.filter((e) => e.checking));
export const takenOut = ({ withdrawals }: Wallet): Cents => total(withdrawals.filter((w) => !w.returnedAt));

export const balanceOf = (wallet: Wallet): Cents => earned(wallet.entries) - takenOut(wallet);

/** A withdrawal that came back doesn't use up the first one. Nor does closing an account and changing your mind. */
export const hasWithdrawn = ({ withdrawals }: Wallet) => withdrawals.some((w) => !w.returnedAt && !w.closing);

export const minimumFor = (wallet: Wallet, { first, later }: Limits): Cents => (hasWithdrawn(wallet) ? later : first);

export const leftToWithdraw = (wallet: Wallet, limits: Limits): Cents => Math.max(0, minimumFor(wallet, limits) - balanceOf(wallet));

export type Request = { id: string; amount: Cents; to: Account };

export function requestProblem(wallet: Wallet, { amount }: Pick<Request, 'amount'>, limits: Limits): 'too little' | 'too much' | null {
  if (!Number.isInteger(amount) || amount < minimumFor(wallet, limits)) return 'too little';
  return amount > balanceOf(wallet) ? 'too much' : null;
}

/** Closing an account sends whatever is there to the first account that works, even under the usual minimum. */
export function closeOut(wallet: Wallet, id: string, now: Date): Wallet {
  const to = usableAccounts(wallet)[0];
  const amount = balanceOf(wallet);
  if (!to || amount <= 0) return wallet;
  return { ...wallet, withdrawals: [...wallet.withdrawals, { id, amount, to, askedAt: now.toISOString(), closing: true }] };
}

export const arrivalWindow = (askedAt: Date) => ({ from: addWorkingDays(askedAt, 1), by: addWorkingDays(askedAt, 3) });

/** Accounts that have sent money back aren't offered again. */
export const usableAccounts = ({ accounts, withdrawals }: Wallet) => accounts.filter((a) => !withdrawals.some((w) => w.returnedAt && w.to.id === a.id));

export const accountName = ({ kind, last4 }: Account) => `${kind === 'card' ? 'Card' : 'Bank'} ending ${last4}`;

/** What payment companies say it usually takes. The one we use has to confirm it. */
export const arrivesIn = ({ kind }: Account) => (kind === 'card' ? 'Often within minutes' : '1 to 3 working days');
