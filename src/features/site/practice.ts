import type { Cents } from '@/lib/money';

/** The practice ad on the homepage. It pays nothing, so it keeps its own simple steps. */
export const practiceSeconds = 6;
export const practiceReward: Cents = 100;
export const practiceSteps = 3;

export const captionAt = (seconds: number) => (seconds < 2 ? 'This is Orsa One.' : seconds < 4.4 ? 'It goes 300 miles on one charge.' : 'And it parks itself.');

export const practiceQuestion = {
  prompt: 'How far does it go on one charge?',
  options: ['200 miles', '300 miles', '400 miles'],
  answer: '300 miles',
} as const;

export type Practice = { stage: 'ready' | 'playing' | 'asking' | 'rating' | 'done'; wrong: string | null };
export const ready: Practice = { stage: 'ready', wrong: null };

type Action = { do: 'play' } | { do: 'end' } | { do: 'answer'; choice: string } | { do: 'rate' };

export function practise(now: Practice, action: Action): Practice {
  switch (action.do) {
    case 'play':
      return now.stage === 'ready' || now.stage === 'done' ? { stage: 'playing', wrong: null } : now;
    case 'end':
      return now.stage === 'playing' ? { stage: 'asking', wrong: null } : now;
    case 'answer':
      if (now.stage !== 'asking') return now;
      return action.choice === practiceQuestion.answer ? { stage: 'rating', wrong: null } : { stage: 'asking', wrong: action.choice };
    case 'rate':
      return now.stage === 'rating' ? { stage: 'done', wrong: null } : now;
  }
}

export const stepsDone = ({ stage }: Practice) => ({ ready: 0, playing: 0, asking: 1, rating: 2, done: practiceSteps })[stage];
