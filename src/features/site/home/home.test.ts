import { describe, expect, it } from 'vitest';
import { earnerQuestions } from '../questions';
import { firstTerms } from '@/features/pricing/terms';
import { coinsFor, nextPay, startAt } from './climb';
import { likes, verdict } from './likes';

describe('the first withdrawal example', () => {
  it('lands exactly on the line, whatever it is', () => {
    for (const first of [500, 2000, 5400, 10_000, 25_000]) {
      let have = startAt(first);
      let count = 0;
      while (have < first && count < 50) have += nextPay(have, count++, first);
      expect(have).toBe(first);
      expect(coinsFor(have, first, 10)).toBe(10);
    }
  });
});

it('sums up the cards that were kept', () => {
  expect(verdict([])).toContain('Nothing');
  expect(verdict(['Cars', 'Music'])).toMatch(/^Cars and music\./);
  expect(verdict(likes.map((l) => l.name))).toContain('everything');
});

it('uses questions that are really on the questions page', () => {
  const all = earnerQuestions(firstTerms).map((x) => x.q);
  for (const q of ['Is this real money?', 'How much can I make?', 'Where does the money go?', 'What if I get a wrong answer?', 'Who can join?']) expect(all).toContain(q);
});
