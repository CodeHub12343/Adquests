import type { Cents } from '@/lib/money';

/** What we add on top of each reward to start with. The product plan gives 25% as an example, and the owner can change it. */
export const feePercent = 25;

export const feeOn = (reward: Cents, fee: number): Cents => Math.round((reward * fee) / 100);

/** What a business pays when one person does everything. */
export const costEach = (reward: Cents, fee: number): Cents => reward + feeOn(reward, fee);

export const billFor = (reward: Cents, people: number, fee: number) => ({
  rewards: reward * people,
  fee: feeOn(reward, fee) * people,
  total: costEach(reward, fee) * people,
});

/** How many people a budget covers. Nobody is started unless there's enough to pay them in full. */
export const peopleFor = (budget: Cents, reward: Cents, fee: number) => Math.floor(budget / costEach(reward, fee));

/** SAMPLE: a starting reward for each of the six ad lengths. Longer ads pay more. */
export const rewardByLength = [
  { seconds: 5, reward: 50 },
  { seconds: 10, reward: 100 },
  { seconds: 20, reward: 300 },
  { seconds: 30, reward: 400 },
  { seconds: 45, reward: 600 },
  { seconds: 60, reward: 1000 },
] as const;
