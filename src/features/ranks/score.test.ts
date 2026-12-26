import { describe, expect, it } from 'vitest';
import { ranks } from '@/data/ranks';
import { firstTerms } from '@/features/pricing/terms';
import type { Entry } from '@/features/wallet/ledger';
import { sampleWallet } from '@/features/wallet/sample';
import { newcomer, rankReady, scoreOf } from './score';
import { standing } from './words';

const step = (sitting: string, name: string): Entry => ({ id: `${sitting}:${name}`, amount: 10, at: '2026-12-24T12:00:00Z', from: { ad: 'orsa-one', step: name } });
const wholeAd = (sitting: string) => ['watch', 'question', 'rate', 'more'].map((s) => step(sitting, s));
const ella = { points: { finishing: 26, facts: 15, thought: 13, real: 14, skills: 6 }, idChecked: false };

describe('score', () => {
  it('adds up to 100 at most', () => {
    expect(firstTerms.weights.reduce((sum, w) => sum + w, 0)).toBe(100);
  });

  it('matches the approved design for the sample person, without counting their old ads twice', () => {
    expect(scoreOf(ella, sampleWallet('almost', new Date()).entries, firstTerms).total).toBe(74);
    expect(scoreOf({ ...ella, idChecked: true }, [], firstTerms).total).toBe(75);
  });

  it('counts a finished ad, a right answer and two opinions', () => {
    expect(scoreOf({ points: newcomer, idChecked: false }, wholeAd('a'), firstTerms).total).toBe(18);
  });

  it('takes nothing away for stopping early', () => {
    expect(scoreOf({ points: newcomer, idChecked: false }, [step('a', 'watch')], firstTerms).total).toBe(14);
  });

  it('never goes past the most a part can add', () => {
    const many = Array.from({ length: 60 }, (_, i) => wholeAd(String(i))).flat();
    expect(scoreOf({ points: newcomer, idChecked: true }, many, firstTerms).total).toBe(85);
  });
});

describe('ranks', () => {
  it('opens at the score, not before', () => {
    expect(rankReady('Silver', { total: 79, skills: 2 }, firstTerms)).toBeNull();
    expect(rankReady('Silver', { total: 80, skills: 0 }, firstTerms)).toBe('Gold');
    expect(rankReady('Gold', { total: 95, skills: 0 }, firstTerms)).toBeNull();
    expect(rankReady('Explorer', { total: 100, skills: 5 }, firstTerms)).toBe('Bronze');
    expect(rankReady('Diamond', { total: 100, skills: 5 }, firstTerms)).toBeNull();
  });
});

describe('what a rank says', () => {
  const now = new Date(2026, 11, 24);
  const ella = { scores: firstTerms.scores, rank: 'Silver', reached: { Explorer: '2026-03-01T12:00:00Z', Bronze: '2026-12-02T12:00:00Z' }, total: 74, skills: 2 } as const;
  const say = (place: number, you: Parameters<typeof standing>[1] = ella) => standing(ranks[place]!, you, now);

  it('fits where this person is', () => {
    expect(ranks.map((_, i) => say(i))).toEqual([
      'You started here in March',
      'You got here this month',
      'You’re here. Gold opens in 6 points.',
      'Opens at 80 points. You have 74.',
      'Opens at 90 points and one skill',
      'Opens at 97 points and two skills',
    ]);
    expect(say(2, { ...ella, total: 79 })).toBe('You’re here. Gold opens in 1 point.');
    expect(say(3, { ...ella, rank: 'Gold', total: 92, skills: 0 })).toBe('You’re here. Platinum needs one skill.');
    expect(say(5, { ...ella, rank: 'Diamond', total: 100 })).toBe('You’re here. There’s nothing higher.');
  });
});
