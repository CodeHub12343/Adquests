import type { Ad } from '@/data/ads';
import { worlds, type WorldId } from '@/data/worlds';
import { maxReward } from '@/features/ads/milestones';
import { shortMoney, type Cents } from '@/lib/money';

/** One thing understood from a sentence. `words` is every bit of the sentence that said it. */
export type Tag = { name: string; words: RegExp } & (
  | { kind: 'world'; world: WorldId }
  | { kind: 'brand'; ad: string }
  | { kind: 'pay'; least?: Cents; most?: Cents }
  | { kind: 'length'; fits: (seconds: number) => boolean }
);

const wordsFor: Record<WorldId, string> = {
  cars: 'cars?|vehicles?|driving',
  tech: 'phones?|mobiles?|tech|technology',
  music: 'music|headphones?|sound|songs?',
  style: 'style|shoes?|trainers?|sneakers?|fashion|clothes',
  food: 'foods?|drinks?|soda|tea|snacks?',
  beauty: 'beauty|skin|soap|makeup',
  travel: 'travel|hotels?|flights?|trips?|holidays?',
  games: 'games?|gaming',
  money: 'money|savings?|banking',
  home: 'home|household|house',
};

const safe = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const exactly = (text: string) => new RegExp(safe(text.trim()), 'gi');
const wholeWords = (pattern: string) => new RegExp(`(?<![\\w$])(?:${pattern})(?!\\w)`, 'gi');

const amount = String.raw`(?:\$\s*(\d+(?:\.\d{1,2})?)|(\d+(?:\.\d{1,2})?)\s*dollars?)`;
const atMost = new RegExp(String.raw`(?:under|below|less than|up to|at most)\s*${amount}`, 'i');
const atLeast = new RegExp(String.raw`(?:(?:over|above|at least|more than|from)\s*)?${amount}(?:\s*(?:\+|and up|or more))?`, 'i');
const seconds = String.raw`(\d+)\s*(?:s\b|secs?\b|seconds?\b)`;
const shorter = new RegExp(String.raw`(under|below|less than|shorter than|up to|within|at most)\s*${seconds}`, 'i');
const longer = new RegExp(String.raw`(?:over|above|more than|longer than|at least)\s*${seconds}`, 'i');

const cents = (match: RegExpMatchArray): Cents => Math.round(Number(match[1] ?? match[2]) * 100);

/** Turns "Phone or car ads over $3" into tags. Words it doesn't know are ignored. */
export function understand(sentence: string, ads: readonly Ad[]): Tag[] {
  const tags: Tag[] = [];
  let rest = sentence;
  const take = (tag: Tag) => {
    tags.push(tag);
    rest = rest.replace(tag.words, ' ');
  };

  // Brands first, so "Mira Skin" isn't also read as the topic "skin".
  for (const ad of ads) {
    const words = wholeWords(safe(ad.brand));
    if (words.test(rest)) take({ kind: 'brand', ad: ad.id, name: ad.brand, words });
  }
  for (const w of worlds) {
    const words = wholeWords(wordsFor[w.id]);
    if (words.test(rest)) take({ kind: 'world', world: w.id, name: w.search, words });
  }

  const most = rest.match(atMost);
  if (most) take({ kind: 'pay', most: cents(most), name: `Up to ${shortMoney(cents(most))}`, words: exactly(most[0]) });
  const least = rest.match(atLeast);
  if (least) take({ kind: 'pay', least: cents(least), name: `${shortMoney(cents(least))} and up`, words: exactly(least[0]) });

  const short = rest.match(shorter);
  if (short) {
    const n = Number(short[2]);
    const including = /up to|within|at most/i.test(short[1]!);
    take({ kind: 'length', fits: (s) => (including ? s <= n : s < n), name: `${including ? 'Up to' : 'Under'} ${n}s`, words: exactly(short[0]) });
  }
  const long = rest.match(longer);
  if (long) {
    const n = Number(long[1]);
    take({ kind: 'length', fits: (s) => (/at least/i.test(long[0]) ? s >= n : s > n), name: `Over ${n}s`, words: exactly(long[0]) });
  }
  const quick = wholeWords('short|quick');
  if (!short && quick.test(rest)) take({ kind: 'length', fits: (s) => s < 30, name: 'Under 30s', words: quick });
  return tags;
}

/** Any of the topics or brands, and every one of the limits. */
export function search(ads: readonly Ad[], tags: readonly Tag[]): Ad[] {
  const about = tags.filter((t) => t.kind === 'world' || t.kind === 'brand');
  return ads.filter(
    (ad) =>
      (!about.length || about.some((t) => (t.kind === 'world' ? t.world === ad.world : t.ad === ad.id))) &&
      tags.every((t) => {
        if (t.kind === 'pay') return maxReward(ad) >= (t.least ?? 0) && maxReward(ad) <= (t.most ?? Infinity);
        return t.kind !== 'length' || t.fits(ad.seconds);
      }),
  );
}

/** Takes a tag's words out of the sentence and tidies what's left. */
export const without = (sentence: string, tag: Tag) =>
  sentence
    .replace(tag.words, ' ')
    .replace(/\s+/g, ' ')
    .replace(/^\s*(?:or|and|,)\s+/i, '')
    .replace(/\s+(?:or|and)\s+((?:or|and)\s|ads?\b)/i, ' $1')
    .replace(/\s+(?:or|and)\s*$/i, '')
    .replace(/\s+,/g, ',')
    .trim();
