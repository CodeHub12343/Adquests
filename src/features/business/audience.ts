import type { Audience, Language, Like, Place } from './types';

export const youngest = 18;
export const oldest = 70;

export const anyone: Audience = { from: youngest, to: oldest, places: [], likes: [], languages: [] };

/** SAMPLE: how many people use the app, and what share of them each choice covers. */
const everybody = 48_200;
const byPlace: Record<Place, number> = { Northeast: 0.18, South: 0.38, Midwest: 0.21, West: 0.23 };
const byLike: Record<Like, number> = { Running: 0.16, Outdoors: 0.19, Fitness: 0.24, Fashion: 0.27, Gaming: 0.31, Travel: 0.29, Tech: 0.33, Food: 0.41 };
const byLanguage: Record<Language, number> = { English: 0.86, Spanish: 0.22 };

const add = (shares: number[]) => (shares.length ? Math.min(1, shares.reduce((a, b) => a + b, 0)) : 1);

/** The share of everybody this group covers. People can like several things, so those overlap instead of adding up. */
export function shareOf({ from, to, places, likes, languages }: Audience): number {
  const age = Math.min(1, ((to - from + 1) / (oldest - youngest + 1)) * 1.05);
  const like = likes.length ? 1 - likes.reduce((miss, l) => miss * (1 - byLike[l]), 1) : 1;
  return age * add(places.map((p) => byPlace[p])) * like * add(languages.map((l) => byLanguage[l]));
}

export const sizeOf = (a: Audience) => Math.round((everybody * shareOf(a)) / 10) * 10;

export const sameGroup = (a: Audience, b: Audience) => {
  const key = (g: Audience) => JSON.stringify([g.from, g.to, [...g.places].sort(), [...g.likes].sort(), [...g.languages].sort()]);
  return key(a) === key(b);
};

const list = (words: string[]) => (words.length < 2 ? words.join('') : `${words.slice(0, -1).join(', ')} and ${words.at(-1)}`);

/** "18 to 54, in the South, into running and outdoors" */
export function groupWords({ from, to, places, likes, languages }: Audience): string {
  const age = from === youngest && to === oldest ? 'Any age from 18' : `${from} to ${to === oldest ? '70 and over' : to}`;
  const where = places.length ? `in the ${list(places)}` : 'anywhere in the US';
  const into = likes.length ? `, into ${list(likes.map((l) => l.toLowerCase()))}` : '';
  const speaks = languages.length ? `, speaking ${list(languages)}` : '';
  return `${age}, ${where}${into}${speaks}`;
}
