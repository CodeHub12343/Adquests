import { isInterestId, type InterestId } from '@/data/interests';
import { isPlanetId, type PlanetId } from '@/data/planets';
import type { Language, Place } from '@/features/business/types';
import type { Settings } from '@/features/news/settings';
import type { Birthday } from '@/lib/dates';
import { isObject } from '@/lib/isObject';
import type { Contact } from './contact';

/** 0 is hardly ever, 1 is sometimes, 2 is often. */
export type HowOften = 0 | 1 | 2;

export type Interest = { id: InterestId; often: HowOften; why: string };

/** Somewhere they're signed in. */
export type Device = {
  id: string;
  name: string;
  kind: 'phone' | 'laptop';
  /** Only when we know it. */
  place?: string;
  at: string;
  /** Nobody has said yet whether this one is theirs. */
  unknown?: boolean;
};

export type SecurityChoices = {
  /** Ask for their face before money moves. */
  faceCheck: boolean;
  tellMe: boolean;
};

/** What someone can change about themselves. */
export type Choices = {
  interests: readonly Interest[];
  /** May we learn from what they watch? Off unless they turned it on. */
  learn: boolean;
  /** The colour of the planet that holds their balance. */
  planet: PlanetId;
  /** Topics they want to hear about when an ad turns up, in their own words. */
  waitingFor: readonly string[];
  /** On a break: no ads and no messages. */
  paused: boolean;
  settings: Settings;
  security: SecurityChoices;
  /** Which part of the US they live in. Null until they tell us, and they never have to. */
  region: Place | null;
  /** What they speak well enough to watch an ad in. */
  languages: readonly Language[];
};

/** One person, as the server knows them. */
export type Profile = Choices & {
  id: string;
  name: string;
  contact: Contact;
  birthday: Birthday;
  country: string;
  joinedAt: string;
  /** When they closed the account. They have 30 days to come back. */
  closedAt: string | null;
  /** Everywhere they're signed in, apart from here. */
  others: readonly Device[];
};

export const isInterest = (i: unknown): i is Interest => isObject(i) && isInterestId(i.id) && [0, 1, 2].includes(i.often as number) && typeof i.why === 'string' && i.why.length <= 160;

export { isPlanetId };

export const picked = (ids: readonly InterestId[]): Interest[] => ids.map((id) => ({ id, often: 1, why: 'You picked this' }));

export const usualSecurity: SecurityChoices = { faceCheck: true, tellMe: true };
