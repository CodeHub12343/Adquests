import { describe, expect, it } from 'vitest';
import { firstTerms } from '@/features/pricing/terms';
import { formatMoney, shortMoney, sum } from '@/lib/money';
import { rewardArcs } from '@/lib/ring';
import { arrivalWindow, balanceOf, beingChecked, closeOut, emptyWallet, leftToWithdraw, minimumFor, requestProblem, takenOut, type Account, type Entry, type Wallet, type Withdrawal } from './ledger';
import { activityByDay, earnedThisMonth, lastSevenDays, receiptsOf, refFor } from './receipts';
import { sampleWallet } from './sample';

const now = new Date(2026, 11, 24, 12, 0, 0);
const later = (seconds: number) => new Date(now.getTime() + seconds * 1000);
const bank: Account = { id: 'b', kind: 'bank', last4: '4821' };
const refusing: Account = { id: 'r', kind: 'bank', last4: '0000' };
const entry = (id: string, amount: number, change: Partial<Entry> = {}): Entry => ({ id, amount, at: now.toISOString(), from: { ad: 'orsa-one', step: 'watch' }, ...change });
const holding = (amount: number): Wallet => ({ ...emptyWallet, entries: [entry('s:watch', amount)] });

describe('closing an account', () => {
  it('sends everything, even under $100', () => {
    const closed = closeOut({ ...holding(6450), accounts: [bank] }, 'w', now);
    expect(balanceOf(closed)).toBe(0);
    expect(closed.withdrawals[0]).toMatchObject({ amount: 6450, to: bank, closing: true });
  });

  it('doesn’t count as the first withdrawal if they come back', () => {
    const closed = closeOut({ ...holding(6450), accounts: [bank] }, 'w', now);
    expect(minimumFor(closed, firstTerms)).toBe(10_000);
  });

  it('changes nothing without money or somewhere to send it', () => {
    const noBank = holding(6450);
    const noMoney = { ...emptyWallet, accounts: [bank] };
    expect(closeOut(noBank, 'w', now)).toBe(noBank);
    expect(closeOut(noMoney, 'w', now)).toBe(noMoney);
  });
});

describe('rewards', () => {
  it('keeps rewards being checked out of the balance', () => {
    const wallet = { ...emptyWallet, entries: [entry('a', 100), entry('b', 300, { checking: true })] };
    expect([balanceOf(wallet), beingChecked(wallet)]).toEqual([100, 300]);
  });
});

describe('withdrawals', () => {
  const asked = (to: Account): Withdrawal => ({ id: 'w', amount: 10_000, to, askedAt: now.toISOString() });

  it('refuses a first withdrawal under $100 and allows exactly $100', () => {
    const say = (amount: number, wallet = holding(10_000)) => requestProblem(wallet, { amount }, firstTerms);
    expect([9999, 10_000, 10_001, 10_000.5].map((x) => say(x))).toEqual(['too little', null, 'too much', 'too little']);
    expect(leftToWithdraw(holding(6450), firstTerms)).toBe(3550);
    const second = { ...holding(11_250), withdrawals: [asked(bank)] };
    expect([499, 500, 1251].map((x) => say(x, second))).toEqual(['too little', null, 'too much']);
  });

  it('puts every cent back when the bank says no, and the $100 rule applies again', () => {
    const back = { ...holding(11_250), withdrawals: [{ ...asked(refusing), returnedAt: later(20).toISOString() }] };
    expect([balanceOf(back), takenOut(back), minimumFor(back, firstTerms)]).toEqual([11_250, 0, 10_000]);
  });

  it('skips weekends when it says when money arrives', () => {
    const { from, by } = arrivalWindow(now); // a Thursday
    expect([from.getDate(), by.getDate()]).toEqual([25, 29]);
  });
});

describe('sample person', () => {
  const almost = sampleWallet('almost', now);

  it('matches the approved wallet design', () => {
    expect(balanceOf(almost)).toBe(6450);
    expect(beingChecked(almost)).toBe(300);
    expect(earnedThisMonth(almost.entries, now)).toBe(4150);
    expect(balanceOf(sampleWallet('ready', now))).toBe(11_250);
    expect(sum(lastSevenDays(almost.entries, now).map((d) => d.amount))).toBe(2250);
  });

  it.each([0, 1, 9])('has nothing dated in the future at %i minutes past midnight', (minutes) => {
    const early = new Date(2026, 11, 24, 0, minutes);
    const wallet = sampleWallet('ready', early);
    expect(wallet.entries.every((e) => new Date(e.at) <= early)).toBe(true);
    expect(sum(lastSevenDays(wallet.entries, early).map((d) => d.amount))).toBe(7050);
  });

  it('explains the whole balance with receipts', () => {
    const paid = receiptsOf(almost.entries).filter((r) => !r.checking);
    expect(sum(paid.map((r) => r.amount))).toBe(6450);
  });
});

describe('activity', () => {
  const wallet: Wallet = { ...sampleWallet('ready', now), withdrawals: [{ id: 'w', amount: 10_000, to: bank, askedAt: now.toISOString() }] };

  it('shows skipped steps on a receipt', () => {
    const [receipt] = receiptsOf([entry('s:watch', 100), entry('s:question', 200, { from: { ad: 'orsa-one', step: 'question' } })]);
    expect(receipt?.amount).toBe(300);
    expect(receipt?.lines.map((l) => l.amount)).toEqual([100, 200, null, null]);
  });

  it('groups by day, newest first, and filters', () => {
    const days = activityByDay(wallet, 'all', now);
    expect(days.slice(0, 2).map((d) => d.day)).toEqual(['Today', 'Yesterday']);
    expect(days[0]?.earned).toBe(400);
    expect(activityByDay(wallet, 'out', now)).toHaveLength(1);
    expect(activityByDay(wallet, 'checking', now)).toHaveLength(0);
  });

  it('gives the same reference every time, and different ones to different receipts', () => {
    const refs = receiptsOf(wallet.entries).map((r) => r.ref);
    expect(new Set(refs).size).toBe(refs.length);
    expect(refFor('abc')).toBe(refFor('abc'));
  });
});

describe('money', () => {
  it('writes cents as dollars', () => {
    expect([0, 5, 6450, 1_234_567, -250].map(formatMoney)).toEqual(['$0.00', '$0.05', '$64.50', '$12,345.67', '−$2.50']);
    expect([10, 100, 10_000].map(shortMoney)).toEqual(['$0.10', '$1', '$100']);
  });

  it('refuses part of a cent', () => {
    expect(() => formatMoney(10.5)).toThrow();
  });
});

describe('reward ring', () => {
  it('matches the approved design for a $10 ad', () => {
    expect(rewardArcs([100, 200, 300, 400])).toEqual([
      { length: 32, rotate: -85 },
      { length: 64, rotate: -43 },
      { length: 96, rotate: 31 },
      { length: 128, rotate: 137 },
    ]);
  });

  it('draws one full circle for a single reward', () => {
    expect(rewardArcs([50])).toEqual([{ length: 360, rotate: -90 }]);
  });
});
