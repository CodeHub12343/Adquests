import { friends } from '@/data/friends';
import type { Rank } from '@/data/ranks';
import { settingsFor } from '@/features/news/settings';
import type { Points } from '@/features/ranks/score';
import { usualSecurity, type Interest, type Profile } from './profile';

/** SAMPLE: someone who has been here a while. */
export const samplePerson = {
  name: 'Ella',
  birthday: { year: 1998, month: 5, day: 14 },
  country: 'United States',
  interests: [
    { id: 'cars', often: 2, why: 'You picked this' },
    { id: 'gaming', often: 1, why: 'You picked this' },
    { id: 'travel', often: 1, why: 'You finished 4 travel ads' },
    { id: 'food', often: 2, why: 'You picked this' },
    { id: 'phones', often: 1, why: 'You asked for more' },
    { id: 'beauty', often: 0, why: 'You skipped 5 beauty ads' },
  ] as Interest[],
  learn: true,
  region: 'South',
  languages: ['English'],
  planet: 'green',
  settings: settingsFor('sample', true),
  security: usualSecurity,
} satisfies Partial<Profile>;

const monthsAgo = (n: number) => {
  const now = new Date();
  return new Date(now.getFullYear(), now.getMonth() - n, 1).toISOString();
};

/** SAMPLE: how far they've got. */
export const sampleProgress = () => ({
  rank: 'Silver' as Rank,
  reached: { Explorer: monthsAgo(9), Bronze: monthsAgo(7), Silver: monthsAgo(3) } as Partial<Record<Rank, string>>,
  points: { finishing: 26, facts: 15, thought: 13, real: 14, skills: 6 } as Points,
  skills: [] as readonly string[],
  idChecked: false,
  friends: friends.map((f) => f.id) as readonly string[],
});

export const nearlyGold: Points = { finishing: 28, facts: 17, thought: 14, real: 14, skills: 6 };
