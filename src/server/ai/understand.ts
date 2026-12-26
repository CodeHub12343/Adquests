import type { Command } from '@/features/ask/answers';
import { brand } from '@/lib/brand';
import type { Db } from '../db';
import { text, type Body } from '../refused';
import { askAi } from './ask';
import { field, line, onlyWords, quoted, shapeOf } from './words';

/** What each command means, for the AI to choose from. It can't choose anything that isn't here. */
const meanings: Record<Command, string> = {
  next: 'they want an ad to watch, or a different one',
  find: 'they want ads of a certain kind, length or pay',
  wallet: 'they ask what they have earned or have',
  pay: 'they want their money, or ask how to get it out',
  higher: 'they want ads that pay more',
  compare: 'they want to compare two products',
  why: 'they ask why they were shown an ad',
  dislike: 'they do not want ads like this one',
  explain: 'they ask what the product in the ad is or does',
  more: 'they ask how much more they could earn',
  done: 'they are finished for now',
  rank: 'they ask about their rank, level or score',
  friends: 'they ask about inviting friends',
  help: 'something is wrong, they are upset, or they need a person',
  hello: 'they are only saying hello',
  none: 'anything else',
};
const list = Object.keys(meanings) as Command[];

const system = `You are the ears of an app called ${brand}, which pays people to watch ads. Someone said or typed something, in any language. Choose the one command that fits what they want:

${list.map((c) => `${c}: ${meanings[c]}`).join('\n')}

When nothing clearly fits, choose "none". A wrong guess is worse than none.

In "search", when the command is "find", write what they're looking for as a short English phrase such as "car ads over $3 under 30 seconds". Otherwise leave it empty.

You only choose. The app writes the answer itself.

${onlyWords}`;

const shape = shapeOf({ command: { type: 'string', enum: list }, search: { type: 'string' } });

/** SAMPLE: a few more ways of saying things than the fixed list knows. */
const alsoMeans: [RegExp, Command, string?][] = [
  [/\b(rich|broke|loaded|cash|cent|earned)\b/, 'wallet'],
  [/\b(bored|entertain|surprise|show me)\b/, 'next'],
  [/\b(tired|sleep|enough|later)\b/, 'done'],
  [/\b(angry|broken|wrong|scam|cheat|stuck)\b/, 'help'],
  [/\b(drive|driving|vehicle|motor)\b/, 'find', 'car ads'],
  [/\b(eat|hungry|snack|lunch)\b/, 'find', 'food ads'],
  [/\b(holiday|trip|fly)\b/, 'find', 'travel ads'],
];

export type Meant = { command: Command; search: string };

export async function understandWords(db: Db, userId: string, body: Body, now: Date): Promise<Meant> {
  const words = text(body.text, 200, undefined, 1);
  const got = await askAi(db, {
    job: 'talking',
    who: `person:${userId}`,
    now,
    system,
    words: quoted('said', words),
    shape,
    most: 1000,
    effort: 'low',
    wait: 12,
    pretend: () => {
      const known = alsoMeans.find(([pattern]) => pattern.test(words.toLowerCase()));
      return { command: known?.[1] ?? 'none', search: known?.[2] ?? '' };
    },
    read: (data): Meant | null => {
      const command = list.find((c) => c === field(data, 'command'));
      return command ? { command, search: command === 'find' ? (line(field(data, 'search'), 80) ?? '') : '' } : null;
    },
  });
  // Without an answer the app says it can't help with that one, the same as it always did.
  return got.ok ? got.data : { command: 'none', search: '' };
}
