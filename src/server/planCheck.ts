import { oldest, youngest } from '@/features/business/audience';
import { facts, kinds, languages, lengths, likes, places, type Audience, type Plan, type Question } from '@/features/business/types';
import { isObject } from '@/lib/isObject';
import { isId, list, oneOf, Refused, text, yes } from './refused';

const bad = () => new Refused(400, 'Something in that doesn’t look right.');

export function whole(value: unknown, least: number, most: number): number {
  if (!Number.isInteger(value) || (value as number) < least || (value as number) > most) throw bad();
  return value as number;
}
export function object(value: unknown): Record<string, unknown> {
  if (!isObject(value)) throw bad();
  return value;
}
const some = <T extends string>(value: unknown, all: readonly T[]): T[] => [...new Set(list(value, all.length).map((v) => oneOf(v, all)))];

/** Like 2027-01-11, or nothing while someone is still choosing. */
function day(value: unknown): string {
  if (value === '') return '';
  if (typeof value !== 'string' || !/^20\d\d-\d\d-\d\d$/.test(value)) throw bad();
  const date = new Date(`${value}T00:00:00Z`);
  if (Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== value) throw bad();
  return value;
}

export function readAudience(value: unknown): Audience {
  const a = object(value);
  const from = whole(a.from, youngest, oldest);
  return { from, to: whole(a.to, from, oldest), places: some(a.places, places), likes: some(a.likes, likes), languages: some(a.languages, languages) };
}

// Words keep their spaces, because someone may still be typing them.
function words(value: unknown, most: number): string {
  if (typeof value !== 'string' || value.length > most) throw bad();
  return value.replace(/[\u0000-\u0008\u000b-\u001f\u007f]/g, '');
}

export function readName(value: unknown): string {
  if (typeof value !== 'string' || !/^[\w-]{1,64}$/.test(value)) throw bad();
  return value;
}

function readQuestion(value: unknown): Question {
  const q = object(value);
  const answers = list(q.answers, 8).map((a) => words(a, 60));
  return { id: readName(q.id), kind: oneOf(q.kind, ['fact', 'pick', 'stars', 'open'] as const), text: words(q.text, 120), answers, right: whole(q.right, 0, Math.max(0, answers.length - 1)), ok: yes(q.ok) };
}

/** The most one person can earn from one campaign, across every step. */
const mostReward = 10_000;

const parts: { [K in keyof Required<Plan>]: (value: unknown) => Plan[K] } = {
  name: (v) => words(v, 34),
  about: (v) => words(v, 160),
  goal: (v) => whole(v, 0, 4),
  kind: (v) => oneOf(v, kinds),
  file: (v) => {
    if (v === null) return null;
    const f = object(v);
    if (f.id !== undefined && !isId(f.id)) throw bad();
    // Whether it's theirs, and how long it is, gets looked up before it's saved.
    return { ...(f.id !== undefined && { id: f.id as string }), name: text(f.name, 200, undefined, 1), video: yes(f.video) };
  },
  seconds: (v) => {
    const found = lengths.find((l) => l === v);
    if (!found) throw bad();
    return found;
  },
  captions: yes,
  said: (v) =>
    list(v, 60).map((line) => {
      const l = object(line);
      if (typeof l.at !== 'number' || !(l.at >= 0 && l.at <= 61)) throw bad();
      return { at: Math.round(l.at * 10) / 10, text: words(l.text, 120) };
    }),
  audience: readAudience,
  know: (v) => some(v, facts),
  questions: (v) => list(v, 20).map(readQuestion),
  pay: (v) => {
    const pay = list(v, 4).map((p) => whole(p, 0, mostReward));
    if (pay.length !== 4 || pay.reduce((a, b) => a + b, 0) > mostReward) throw new Refused(400, 'One person can earn up to $100 from a campaign.');
    return pay as unknown as Plan['pay'];
  },
  budget: (v) => whole(v, 0, 100_000_000),
  daily: (v) => whole(v, 0, 100_000_000),
  most: (v) => whole(v, 0, 10_000_000),
  starts: day,
  ends: day,
};

/** Reads part of a plan someone sent. Anything we don't know about is refused, not saved. */
export function readPlan(value: unknown): Partial<Plan> {
  const sent = object(value);
  return Object.fromEntries(
    Object.entries(sent).map(([key, v]) => {
      if (!Object.hasOwn(parts, key)) throw bad();
      return [key, parts[key as keyof Plan](v)];
    }),
  );
}
