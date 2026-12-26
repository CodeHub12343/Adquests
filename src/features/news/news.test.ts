import { describe, expect, it } from 'vitest';
import { adsFor } from '@/data/ads';
import { firstTerms } from '@/features/pricing/terms';
import { rankReady, scoreOf } from '@/features/ranks/score';
import { emptyWallet, type Wallet } from '@/features/wallet/ledger';
import { sampleWallet } from '@/features/wallet/sample';
import { headline, newsFor } from './news';
import { moveQuiet, quietLength, settingsFor, toggle } from './settings';

const now = new Date(2026, 11, 24, 15, 0);
const points = { finishing: 26, facts: 15, thought: 13, real: 14, skills: 6 };
const member = { rank: 'Silver', reached: { Silver: '2026-09-01T12:00:00Z' }, interests: [{ id: 'cars', often: 2, why: '' }], paused: false } as const;
const scored = (wallet: Wallet) => {
  const s = scoreOf({ points, idChecked: false }, wallet.entries, firstTerms);
  return { ...s, ready: rankReady('Silver', s, firstTerms) };
};

const ella = {
  member,
  ads: adsFor('Silver'),
  wallet: sampleWallet('almost', now),
  score: scored(sampleWallet('almost', now)),
  devices: [{ id: 'chicago', name: 'Another phone', kind: 'phone' as const, place: 'Chicago', at: new Date(2026, 11, 24, 9, 12).toISOString(), unknown: true }],
  decided: [],
  threads: [{ id: 'fizzle', title: 'Your Fizzle reward', unread: true, messages: [{ from: 'you' as const, text: '', at: '' }, { from: 'support' as const, text: '', at: '' }] }],
  hear: settingsFor('sample', true).hear,
  now,
  terms: firstTerms,
};
const shown = (change: Partial<typeof ella> | object = {}) => newsFor({ ...ella, ...change }).map((n) => `${n.title}: ${n.text}`);

describe('notifications', () => {
  it('match the approved design for the sample person', () => {
    expect(shown()).toEqual([
      'New phone signed in: Chicago, 9:12 am. Was that you?',
      'You earned $4.00: Hushtone, all 3 rewards',
      'A car ad for you: Orsa One, up to $10.00',
      '6 points from Gold: Adding two skills would do it',
      'Leo finished a first ad: You both got $2.00',
      'We answered you: About your Fizzle reward',
    ]);
  });

  it('never have two with the same id', () => {
    const ids = newsFor(ella).map((n) => n.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('leave out topics that are turned off, but never security', () => {
    const hear = { ...ella.hear, ads: [], rewards: [] };
    expect(shown({ hear })).toEqual(['New phone signed in: Chicago, 9:12 am. Was that you?', 'We answered you: About your Fizzle reward']);
  });

  it('stop suggesting ads during a break', () => {
    expect(shown({ member: { ...member, paused: true } }).join()).not.toContain('Orsa One');
  });

  it('say nothing to someone who just joined and said no to messages', () => {
    const newcomer = { rank: 'Explorer', reached: { Explorer: now.toISOString() }, interests: [{ id: 'cars', often: 1, why: '' }], paused: false };
    const zero = { finishing: 0, facts: 0, thought: 0, real: 14, skills: 0 };
    const score = { ...scoreOf({ points: zero, idChecked: false }, [], firstTerms), ready: null };
    expect(shown({ member: newcomer, wallet: emptyWallet, score, devices: [], threads: [], hear: settingsFor('new', false).hear })).toEqual([]);
  });

  it('follow money to the bank', () => {
    const w = { id: 'w1', amount: 5000, to: { id: 'b', kind: 'bank' as const, last4: '4821' }, askedAt: now.toISOString() };
    expect(shown({ wallet: { ...ella.wallet, withdrawals: [w] } })).toContain('$50.00 is on its way: Bank ending 4821');
    expect(shown({ wallet: { ...ella.wallet, withdrawals: [{ ...w, returnedAt: now.toISOString() }] } })).toContain('$50.00 came back: Nothing is lost. It’s in your wallet.');
  });

  it.each([[0, 'Nothing new'], [1, 'One new thing'], [3, 'Three new things'], [12, '12 new things']])('%i reads as %s', (n, words) => {
    expect(headline(n).join(' ')).toBe(words);
  });
});

describe('what I hear about', () => {
  const start = settingsFor('new', false);

  it('starts with nothing that needs a yes', () => {
    expect([start.hear.ads, start.hear.tips]).toEqual([[], []]);
    expect(settingsFor('new', true).hear.ads).toEqual(['phone']);
  });

  it('turns one channel on and off again', () => {
    const on = toggle(start, 'ads', 'email');
    expect(on.hear.ads).toEqual(['email']);
    expect(toggle(on, 'ads', 'email')).toEqual(start);
  });

  it('keeps security on', () => {
    expect(toggle(start, 'security', 'text')).toBe(start);
  });
});

describe('quiet hours', () => {
  it('go past midnight', () => {
    expect(quietLength({ from: 22, until: 8 })).toBe(10);
    expect(moveQuiet({ from: 23, until: 8 }, 'from', 24)).toEqual({ from: 0, until: 8 });
    expect(moveQuiet({ from: 0, until: 8 }, 'from', -1)).toEqual({ from: 23, until: 8 });
  });

  it('never start and end at the same hour', () => {
    const quiet = { from: 7, until: 8 };
    expect(moveQuiet(quiet, 'from', 8)).toBe(quiet);
  });
});
