import { countryList } from '@/data/countries';
import type { InterestId } from '@/data/interests';
import type { Place } from '@/features/business/types';
import type { Birthday } from '@/lib/dates';

export type Draft = {
  email: string;
  /** They've picked a password, so the rest of sign-up has somewhere to go. The password itself is never kept here. */
  joined: boolean;
  name: string;
  birthday: Birthday | null;
  country: string;
  /** Only for the US, and only if they want to say. */
  region: Place | null;
  interests: readonly InterestId[];
  learn: boolean;
  messages: boolean;
};

export const emptyDraft: Draft = {
  email: '',
  joined: false,
  name: '',
  birthday: null,
  country: countryList[0]!.name,
  region: null,
  interests: [],
  learn: false,
  messages: false,
};

/** Who may join. The server sends today's, and checks them again before it makes an account. */
export type Rules = { open: boolean; countries: readonly string[]; age: number };
export const usualRules: Rules = { open: true, countries: countryList.filter((c) => c.open).map((c) => c.name), age: 18 };

export const fewestInterests = 3;

export const daysIn = (year: number, month: number) => new Date(year, month, 0).getDate();

export function ageOn({ year, month, day }: Birthday, today: Date): number {
  const hadBirthday = today.getMonth() + 1 > month || (today.getMonth() + 1 === month && today.getDate() >= day);
  return today.getFullYear() - year - (hadBirthday ? 0 : 1);
}

export const steps = ['/register', '/register/about', '/register/country', '/register/interests', '/register/comfort', '/register/pay', '/register/agree'] as const;

/** What has to be true before someone can move past a step. Steps with nothing to fill in aren't listed. */
const finished: Partial<Record<(typeof steps)[number], (d: Draft, today: Date, rules: Rules) => boolean>> = {
  '/register': (d) => d.joined,
  '/register/about': (d, today, { age }) => d.name.trim() !== '' && d.birthday !== null && ageOn(d.birthday, today) >= age,
  '/register/country': (d, _, { countries }) => countries.includes(d.country),
  '/register/interests': (d) => d.interests.length >= fewestInterests,
};

export const isFinished = (step: (typeof steps)[number], draft: Draft, today: Date, rules = usualRules) => finished[step]?.(draft, today, rules) ?? true;

/** The first step before this one that still needs something, for people who open a step's address directly. */
export const missingBefore = (step: (typeof steps)[number], draft: Draft, today: Date, rules = usualRules) =>
  steps.slice(0, steps.indexOf(step)).find((earlier) => !isFinished(earlier, draft, today, rules));
