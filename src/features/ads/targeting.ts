import type { InterestId } from '@/data/interests';
import type { WorldId } from '@/data/worlds';
import { oldest } from '@/features/business/audience';
import type { Audience, Language, Like, Place } from '@/features/business/types';

/** Businesses pick from eight likes, and people from fifteen interests. This is how the two lists meet. */
export const interestsFor: Record<Like, readonly InterestId[]> = {
  Running: ['wellness'],
  Outdoors: ['travel', 'wellness'],
  Fitness: ['wellness'],
  Fashion: ['fashion', 'beauty'],
  Gaming: ['gaming'],
  Travel: ['travel'],
  Tech: ['technology', 'phones'],
  Food: ['food'],
};

export const worldFor: Record<Like, WorldId> = { Running: 'style', Outdoors: 'travel', Fitness: 'style', Fashion: 'style', Gaming: 'games', Travel: 'travel', Tech: 'tech', Food: 'food' };

export type Viewer = {
  age: number;
  /** Only when they've told us. */
  region: Place | null;
  languages: readonly Language[];
  interests: readonly { id: InterestId; often: number }[];
};

/** Interests this person hasn't turned down that go with what the business asked for. */
export const shared = (likes: readonly Like[], { interests }: Pick<Viewer, 'interests'>): InterestId[] => {
  const wanted = new Set(likes.flatMap((l) => interestsFor[l]));
  return interests.filter((i) => i.often > 0 && wanted.has(i.id)).map((i) => i.id);
};

/** Whether someone is in the group a business asked for. Anything they haven't told us counts as not knowing, never as a yes. */
export function suits(a: Audience, v: Viewer): boolean {
  if (v.age < a.from || (a.to < oldest && v.age > a.to)) return false;
  if (a.places.length && (!v.region || !a.places.includes(v.region))) return false;
  if (a.languages.length && !a.languages.some((l) => v.languages.includes(l))) return false;
  return !a.likes.length || shared(a.likes, v).length > 0;
}
