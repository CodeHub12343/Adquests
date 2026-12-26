import { expect, it } from 'vitest';
import { practiceQuestion, practise, ready, stepsDone, type Practice } from './practice';

const wrongChoice = practiceQuestion.options.find((o) => o !== practiceQuestion.answer)!;

it('goes from watching to answering to rating, one step at a time', () => {
  let now: Practice = ready;
  const seen = [stepsDone(now)];
  for (const action of [{ do: 'play' }, { do: 'end' }, { do: 'answer', choice: practiceQuestion.answer }, { do: 'rate' }] as const) {
    now = practise(now, action);
    seen.push(stepsDone(now));
  }
  expect(seen).toEqual([0, 0, 1, 2, 3]);
});

it('lets someone try again after a wrong answer', () => {
  const asking: Practice = { stage: 'asking', wrong: null };
  const missed = practise(asking, { do: 'answer', choice: wrongChoice });
  expect(missed).toEqual({ stage: 'asking', wrong: wrongChoice });
  expect(practise(missed, { do: 'answer', choice: practiceQuestion.answer }).stage).toBe('rating');
});

it('ignores steps taken out of order', () => {
  expect(practise(ready, { do: 'rate' })).toBe(ready);
  expect(practise(ready, { do: 'end' })).toBe(ready);
  expect(practise(ready, { do: 'answer', choice: practiceQuestion.answer })).toBe(ready);
});
