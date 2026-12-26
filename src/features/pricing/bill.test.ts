import { describe, expect, it } from 'vitest';
import { billFor, costEach, feeOn, peopleFor, rewardByLength } from './bill';

describe('what a business pays', () => {
  it('matches the table in the product plan', () => {
    const table = [[100, 25, 125], [300, 75, 375], [500, 125, 625], [1000, 250, 1250], [2500, 625, 3125], [5000, 1250, 6250], [10_000, 2500, 12_500]] as const;
    for (const [reward, fee, total] of table) {
      expect(feeOn(reward, 25)).toBe(fee);
      expect(costEach(reward, 25)).toBe(total);
    }
  });

  it('adds up, and stays in whole cents', () => {
    for (let reward = 1; reward <= 10_000; reward += 7) {
      const bill = billFor(reward, 137, 25);
      expect(bill.rewards + bill.fee).toBe(bill.total);
      expect(Number.isInteger(bill.total)).toBe(true);
    }
  });

  it('never promises more people than the money covers', () => {
    expect(peopleFor(18_000, 300, 25)).toBe(48);
    expect(peopleFor(100, 100, 25)).toBe(0);
    for (const reward of [100, 300, 1700]) {
      const people = peopleFor(100_000, reward, 25);
      expect(billFor(reward, people, 25).total).toBeLessThanOrEqual(100_000);
      expect(billFor(reward, people + 1, 25).total).toBeGreaterThan(100_000);
    }
  });

  it('never pays less for a longer ad', () => {
    const rewards = rewardByLength.map((r) => r.reward);
    expect(rewards).toEqual([...rewards].sort((a, b) => a - b));
  });
});
