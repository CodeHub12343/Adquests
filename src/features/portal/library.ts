import type { AnswerKind } from '@/features/business/types';

type Starter = { text: string; how: string; kind: AnswerKind; answers: string[] };

const blank = ['', '', ''];
const pickOne = (text: string): Starter => ({ text, how: 'Pick an answer', kind: 'fact', answers: blank });
const sideBySide = (text: string, answers = ['The first one', 'The second one']): Starter => ({ text, how: 'Side by side', kind: 'pick', answers });
const ownWords = (text: string): Starter => ({ text, how: 'Type or say it', kind: 'open', answers: [] });

/** Questions that work for almost anything. Ones with empty answers still need the business to fill them in. */
export const library: { name: string; questions: Starter[] }[] = [
  {
    name: 'Memory',
    questions: [
      pickOne('What was the one thing it does better?'),
      pickOne('What was it called?'),
      pickOne('What happened at the end?'),
      { text: 'True or false: it comes in four sizes.', how: 'True or false', kind: 'fact', answers: ['True', 'False'] },
    ],
  },
  {
    name: 'Opinion',
    questions: [
      { text: 'How many stars would you give it?', how: 'Stars', kind: 'stars', answers: [] },
      { text: 'Would you tell a friend about it?', how: 'Yes, no or maybe', kind: 'pick', answers: ['Yes', 'No', 'Maybe'] },
      { ...pickOne('Which word fits it best?'), kind: 'pick' },
    ],
  },
  {
    name: 'Choice',
    questions: [sideBySide('Which box would you pick up first?'), sideBySide('Which one looks more expensive?'), sideBySide('This, or what you use now?', ['This one', 'What I use now'])],
  },
  { name: 'Open', questions: [ownWords('What would stop you buying it?'), ownWords('Tell us about the last pair you bought.'), ownWords('What’s missing?')] },
];
