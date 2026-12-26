import { describe, expect, it } from 'vitest';
import { ads, findAd, type Ad } from '@/data/ads';
import { rightAnswers } from '@/server/answers';
import { earnedAfter, maxReward } from '@/features/ads/milestones';
import { reduceSession, robotLine, startSession, type Session, type SessionEvent } from './session';

const car = findAd('orsa-one')!;
const started = (ad: Ad, done = 0) => reduceSession(ad, startSession(), { type: 'started', done });
/** Plays the part of the server, which answers straight away. */
const served = (ad: Ad, s: Session, e: SessionEvent): Session => {
  const after = reduceSession(ad, s, e);
  if (!after.checking) return after;
  const wrong = after.checking.kind === 'question' && after.checking.value !== rightAnswers[ad.id];
  return reduceSession(ad, after, wrong ? { type: 'wrong' } : { type: 'landed', done: after.done + 1 });
};
const play = (ad: Ad, events: SessionEvent[], from: Session = started(ad)) => events.reduce((s, e) => served(ad, s, e), from);
const watchAll: SessionEvent = { type: 'tick', seconds: 999 };
const advance: SessionEvent = { type: 'advance' };

describe('ad session', () => {
  it('pays $10.00 for finishing everything', () => {
    const s = play(car, [
      watchAll,
      { type: 'carryOn' },
      { type: 'answer', optionId: '300' },
      advance,
      { type: 'pickStars', stars: 2 },
      { type: 'sendRating' },
      advance,
      { type: 'carryOn' },
      { type: 'write', text: 'A cheaper price' },
      { type: 'sendText' },
      advance,
    ]);
    expect(s.stage).toBe('paid');
    expect(earnedAfter(car, s.done)).toBe(1000);
  });

  it('keeps $6.00 when someone stops after three steps', () => {
    const s = play(car, [watchAll, { type: 'carryOn' }, { type: 'answer', optionId: '300' }, advance, { type: 'pickStars', stars: 5 }, { type: 'sendRating' }, advance, { type: 'payMe' }]);
    expect(s.stage).toBe('paid');
    expect(earnedAfter(car, s.done)).toBe(600);
  });

  it('never pays twice for watching again', () => {
    const s = play(car, [watchAll, { type: 'replay' }, watchAll, { type: 'replay' }, watchAll]);
    expect(s.done).toBe(1);
  });

  it('never pays twice for tapping twice', () => {
    const answered = play(car, [watchAll, { type: 'carryOn' }, { type: 'answer', optionId: '300' }, { type: 'answer', optionId: '300' }]);
    expect(answered.done).toBe(2);
    const rated = play(car, [advance, { type: 'pickStars', stars: 1 }, { type: 'sendRating' }, { type: 'sendRating' }], answered);
    expect(rated.done).toBe(3);
  });

  it('gives another go after a wrong answer', () => {
    const wrong = play(car, [watchAll, { type: 'carryOn' }, { type: 'answer', optionId: '200' }]);
    expect(wrong).toMatchObject({ done: 1, wrongId: '200', message: 'Not 200. Have another go, or watch again.' });
    expect(play(car, [{ type: 'answer', optionId: '300' }], wrong).done).toBe(2);
  });

  it('returns to the question after watching again', () => {
    const s = play(car, [watchAll, { type: 'carryOn' }, { type: 'answer', optionId: '200' }, { type: 'replay' }, watchAll, { type: 'carryOn' }]);
    expect(s.stage).toBe('question');
  });

  it('pays the same for one star and five', () => {
    const rate = (stars: number) => play(car, [watchAll, { type: 'carryOn' }, { type: 'answer', optionId: '300' }, advance, { type: 'pickStars', stars }, { type: 'sendRating' }]).done;
    expect(rate(1)).toBe(rate(5));
  });

  it('pays nothing before the ad is finished', () => {
    const s = play(car, [{ type: 'tick', seconds: 30 }, { type: 'payMe' }]);
    expect(s).toMatchObject({ stage: 'watch', done: 0, message: 'Nothing earned yet. Finish the ad for $1.00.' });
  });

  it('stops the clock while paused or while asking the AI', () => {
    expect(play(car, [{ type: 'pause' }, watchAll]).watched).toBe(0);
    expect(play(car, [{ type: 'openAsk' }, watchAll]).watched).toBe(0);
  });

  it('will not accept steps out of order', () => {
    const s = play(car, [{ type: 'answer', optionId: '300' }, { type: 'pickStars', stars: 5 }, { type: 'sendRating' }, { type: 'write', text: 'long enough' }, { type: 'sendText' }]);
    expect(s.done).toBe(0);
  });

  it('pays nothing until the server says so', () => {
    const watched = reduceSession(car, started(car), watchAll);
    expect(watched).toMatchObject({ done: 0, checking: { step: 'watch', kind: 'watch' } });
    // Nothing else works while it's being checked, and a lost connection keeps the place.
    for (const e of [{ type: 'carryOn' }, { type: 'replay' }, { type: 'payMe' }] as SessionEvent[]) expect(reduceSession(car, watched, e)).toBe(watched);
    expect(reduceSession(car, watched, { type: 'failed', why: 'No connection', again: true })).toMatchObject({ checking: watched.checking, message: 'No connection' });
    expect(reduceSession(car, watched, { type: 'landed', done: 1 }).done).toBe(1);
    expect(reduceSession(car, started(car, 1), { type: 'landed', done: 1 }).done).toBe(1);
  });

  it('doesn’t play before the reward is set aside, and picks up where someone left off', () => {
    expect(reduceSession(car, startSession(), watchAll).watched).toBe(0);
    const back = play(car, [{ type: 'carryOn' }], started(car, 2));
    expect(back).toMatchObject({ stage: 'rate', done: 2 });
  });

  it.each(ads)('can finish $brand and earn all of it', (ad) => {
    let s = started(ad);
    for (let i = 0; i < 40 && s.stage !== 'paid'; i++) {
      const e: SessionEvent = s.next
        ? advance
        : s.stage === 'watch'
          ? s.done
            ? { type: 'carryOn' }
            : watchAll
          : s.stage === 'question'
            ? { type: 'answer', optionId: rightAnswers[ad.id]! }
            : s.stage === 'rate'
              ? s.stars
                ? { type: 'sendRating' }
                : { type: 'pickStars', stars: 3 }
              : s.stage === 'choice'
                ? { type: 'carryOn' }
                : s.text
                  ? { type: 'sendText' }
                  : { type: 'write', text: 'Something honest' };
      expect(robotLine(ad, s)).not.toBe('');
      s = served(ad, s, e);
    }
    expect(s.stage).toBe('paid');
    expect(earnedAfter(ad, s.done)).toBe(maxReward(ad));
  });
});

describe('a real ad', () => {
  const pick = (id: string) => ({ id, label: id, short: id });
  const real: Ad = {
    ...car,
    seconds: 20,
    question: undefined,
    morePrompt: undefined,
    milestones: [
      { id: 'watch', kind: 'watch', reward: 50 },
      { id: 'question', kind: 'question', reward: 75, asks: [{ id: 'a', prompt: 'What’s it made from?', options: [pick('Tin'), pick('Clay')] }, { id: 'b', prompt: 'Which one?', options: [pick('Red'), pick('Blue')], opinion: true }] },
    ],
    real: { file: '/api/media/x', video: true, length: 20.4, wants: 'Everyone', liked: false },
  };
  const go = (s: Session, ...events: SessionEvent[]) => events.reduce((was, e) => reduceSession(real, was, e), s);
  const landed: SessionEvent = { type: 'landed', done: 1 };

  it('follows the video, and only asks for the reward at the end', () => {
    const s = go(started(real), { type: 'at', share: 0.5 });
    expect(s).toMatchObject({ watched: 10, checking: null });
    expect(go(s, { type: 'at', share: 1 }).checking).toMatchObject({ kind: 'watch' });
  });

  it('carries on from where they were', () => {
    expect(go(startSession(), { type: 'started', done: 0, share: 0.6 }).watched).toBeCloseTo(12);
    expect(go(startSession(), { type: 'started', done: 1, asked: 1 })).toMatchObject({ done: 1, asked: 1, watched: 20 });
  });

  it('asks each question in turn, and thanks people for an opinion', () => {
    const first = go(started(real), { type: 'at', share: 1 }, landed, { type: 'carryOn' });
    expect(robotLine(real, first)).toBe('What’s it made from?');
    const second = go(first, { type: 'answer', optionId: 'Tin' }, { type: 'nextQuestion', asked: 1 });
    expect(second).toMatchObject({ checking: null, done: 1 });
    expect(robotLine(real, second)).toBe('Which one?');
    expect(go(second, { type: 'answer', optionId: 'Blue' }, { type: 'landed', done: 2 }).message).toBe('Thanks. $0.75 is yours.');
  });
});
