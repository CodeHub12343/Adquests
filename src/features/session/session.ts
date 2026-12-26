import type { Ad, Ask } from '@/data/ads';
import { earnedAfter, maxReward } from '@/features/ads/milestones';
import { formatMoney } from '@/lib/money';

export type Stage = 'watch' | 'question' | 'rate' | 'choice' | 'more' | 'paid';

type Earning = 'watch' | 'question' | 'rate' | 'more';
export type Claim = { step: string; kind: Earning; value?: string | number };

export type Session = {
  stage: Stage;
  /** How many of the ad's steps are finished. Steps can only be finished in order. */
  done: number;
  /** The last reward is waiting for a person to read what they wrote. */
  held: boolean;
  /** Seconds of the ad that have played. */
  watched: number;
  playing: boolean;
  /** Goes up each time the ad starts again from the beginning. */
  run: number;
  /** How far into this step's questions they are. A business can ask several. */
  asked: number;
  wrongId: string | null;
  rightId: string | null;
  /** The server has set this ad's rewards aside. Nothing plays until it has. */
  ready: boolean;
  /** A step that's finished here, while the server checks it. Only the server's answer pays. */
  checking: Claim | null;
  /** Why this ad can't be played, and whether it's worth another try. */
  blocked: { why: string; again: boolean } | null;
  stars: number;
  text: string;
  /** What the robot is saying, when it isn't the usual line for this stage. */
  message: string | null;
  /** True right after a reward lands, while it's being celebrated. */
  celebrating: boolean;
  /** Where to go once the celebration ends. */
  next: Stage | null;
  asking: boolean;
  reply: string | null;
};

export type SessionEvent =
  | { type: 'started'; done: number; /** Share of a real ad they'd already watched. */ share?: number; asked?: number }
  | { type: 'blocked'; why: string; again: boolean }
  | { type: 'retry' }
  | { type: 'landed'; done: number; held?: boolean }
  | { type: 'reword' }
  | { type: 'wrong' }
  | { type: 'nextQuestion'; asked: number }
  | { type: 'failed'; why: string; again: boolean }
  | { type: 'tick'; seconds: number }
  | { type: 'at'; share: number }
  | { type: 'togglePlay' }
  | { type: 'pause' }
  | { type: 'replay' }
  | { type: 'carryOn' }
  | { type: 'answer'; optionId: string }
  | { type: 'pickStars'; stars: number }
  | { type: 'sendRating' }
  | { type: 'write'; text: string }
  | { type: 'sendText' }
  | { type: 'say'; message: string }
  | { type: 'advance' }
  | { type: 'payMe' }
  | { type: 'openAsk' }
  | { type: 'closeAsk' }
  | { type: 'reply'; text: string };

export const startSession = (): Session => ({
  stage: 'watch',
  done: 0,
  held: false,
  watched: 0,
  playing: true,
  run: 0,
  asked: 0,
  wrongId: null,
  rightId: null,
  ready: false,
  checking: null,
  blocked: null,
  stars: 0,
  text: '',
  message: null,
  celebrating: false,
  next: null,
  asking: false,
  reply: null,
});

/** SAMPLE ads are stand-ins, and a long one plays in about 12 seconds. Real videos play at normal speed. */
export const longestPreview = 12;

const shortestAnswer = 8;
export const wroteEnough = (text: string) => text.trim().length >= shortestAnswer;

/** The question on screen now: the business's own, or the sample's. */
export function askNow(ad: Ad, s: Pick<Session, 'done' | 'asked'>): Ask | undefined {
  const step = ad.milestones[s.done];
  if (step?.asks) return step.asks[s.asked];
  if (step?.kind === 'question' && ad.question) return { id: 'sample', prompt: ad.question.prompt, options: ad.question.options };
  return step?.kind === 'more' && ad.morePrompt ? { id: 'sample', prompt: ad.morePrompt } : undefined;
}

/** The stage where the step after `done` happens. Longer writing is always offered, never forced. */
export function stageAfter(ad: Ad, done: number): Stage {
  const milestone = ad.milestones[done];
  if (!milestone) return 'paid';
  return milestone.kind === 'more' ? 'choice' : milestone.kind;
}

export const adEnded = (ad: Ad, s: Session) => s.stage === 'watch' && s.watched >= ad.seconds;

export function whatsLeft(ad: Ad, done: number): string {
  const milestone = ad.milestones[done];
  if (!milestone) return 'You’ve earned all of it.';
  const left = maxReward(ad) - earnedAfter(ad, done);
  return `${formatMoney(left)} left. The next reward pays ${formatMoney(milestone.reward)}.`;
}

/** Hands the current step to the server. Only the step that's next in line can be checked. */
function claim(ad: Ad, s: Session, kind: Earning, value?: string | number): Session {
  const milestone = ad.milestones[s.done];
  return milestone?.kind === kind ? { ...s, checking: { step: milestone.id, kind, value }, wrongId: null, message: null } : s;
}

/** The server has paid for a step. */
function land(ad: Ad, s: Session, done: number, held = false): Session {
  const { kind, value } = s.checking!;
  const milestone = ad.milestones[done - 1]!;
  const finished = done === ad.milestones.length;
  const reward = formatMoney(milestone.reward);
  const opinion = askNow(ad, s)?.opinion;
  const praise = { watch: null, question: opinion ? `Thanks. ${reward} is yours.` : `Correct! ${reward} is yours.`, rate: `Thanks for being honest. ${reward} is yours.`, more: null }[kind];
  const message = held ? `Thank you. A person reads that one before the ${reward} is yours.` : praise ?? (finished ? `That’s the full ring. All ${formatMoney(maxReward(ad))} is yours.` : null);

  // After watching, the viewer decides when the question starts.
  const next = kind === 'watch' && !finished ? null : stageAfter(ad, done);
  return { ...s, done, held, asked: 0, message, next, checking: null, wrongId: null, rightId: kind === 'question' ? String(value) : null, celebrating: true };
}

/** They've got this far. At the end, the first reward gets checked. */
function watchTo(ad: Ad, s: Session, watched: number): Session {
  if (!s.ready || s.stage !== 'watch' || !s.playing || s.asking || s.watched >= ad.seconds) return s;
  const after = { ...s, watched: Math.min(ad.seconds, watched) };
  if (after.watched < ad.seconds) return after;
  const stopped = { ...after, playing: false };
  return stopped.done === 0 ? claim(ad, stopped, 'watch') : { ...stopped, message: null };
}

const toPaid = (s: Session): Session => ({ ...s, stage: 'paid', playing: false, asking: false, next: null, checking: null });

export function reduceSession(ad: Ad, s: Session, event: SessionEvent): Session {
  /** A reward is being checked or celebrated, so nothing else moves. */
  const busy = s.next !== null || s.checking !== null;
  switch (event.type) {
    case 'started':
      // Someone who left halfway picks up after the last step they were paid for.
      return event.done
        ? { ...s, ready: true, blocked: null, done: event.done, asked: event.asked ?? 0, watched: ad.seconds, playing: false, message: 'Welcome back. What you’ve earned is safe.' }
        : { ...s, ready: true, blocked: null, watched: Math.min(0.99, event.share ?? 0) * ad.seconds };
    case 'blocked':
      return { ...s, blocked: { why: event.why, again: event.again }, checking: null };
    case 'retry':
      return { ...s, blocked: null, run: s.run + 1, watched: s.done ? s.watched : 0 };
    case 'landed':
      return s.checking && event.done > s.done ? land(ad, s, event.done, event.held) : { ...s, checking: null };
    case 'wrong': {
      const picked = askNow(ad, s)?.options?.find((o) => o.id === s.checking?.value);
      return picked ? { ...s, checking: null, wrongId: picked.id, message: `Not ${picked.short}. Have another go, or watch again.` } : { ...s, checking: null };
    }
    case 'reword':
      return { ...s, checking: null, message: 'That doesn’t seem to answer the question. Good or bad, tell me what you really think.' };
    case 'nextQuestion':
      return { ...s, checking: null, wrongId: null, asked: event.asked, stars: 0, text: '', message: null };
    case 'failed':
      return { ...s, checking: event.again ? s.checking : null, message: event.why };
    case 'tick':
      return watchTo(ad, s, s.watched + event.seconds);
    case 'at':
      return watchTo(ad, s, event.share * ad.seconds);
    case 'togglePlay':
      if (busy) return s;
      return adEnded(ad, s) ? { ...s, watched: 0, run: s.run + 1, playing: true, message: null, celebrating: false } : { ...s, playing: !s.playing };
    case 'pause':
      return s.playing ? { ...s, playing: false } : s;
    case 'replay':
      if (busy) return s;
      return { ...s, stage: 'watch', watched: 0, run: s.run + 1, playing: true, message: 'Rolling it again.', wrongId: null, celebrating: false };
    case 'carryOn':
      if (busy) return s;
      return { ...s, stage: s.stage === 'choice' ? 'more' : stageAfter(ad, s.done), message: null, wrongId: null, celebrating: false };
    case 'answer': {
      if (s.stage !== 'question' || busy || !askNow(ad, s)?.options) return s;
      return claim(ad, s, 'question', event.optionId);
    }
    case 'pickStars':
      if (s.stage !== 'rate' || busy) return s;
      return { ...s, stars: event.stars, message: event.stars < 3 ? 'Fair enough. Low scores pay the same.' : null };
    case 'sendRating':
      if (s.stage !== 'rate' || busy) return s;
      return s.stars ? claim(ad, s, 'rate', s.stars) : { ...s, message: 'Tap a star first. Any score pays the same.' };
    case 'write':
      return { ...s, text: event.text };
    case 'sendText':
      if (s.stage !== 'more' || busy) return s;
      return wroteEnough(s.text) ? claim(ad, s, 'more', s.text.trim()) : { ...s, message: 'Add a few more words and it counts.' };
    case 'say':
      return busy ? s : { ...s, message: event.message };
    case 'advance':
      if (!s.next) return s;
      return s.next === 'paid' ? toPaid(s) : { ...s, stage: s.next, next: null, message: null, celebrating: false };
    case 'payMe': {
      if (s.checking) return s.asking ? { ...s, reply: 'One second. I’m checking your last step.' } : s;
      if (s.done > 0) return toPaid(s);
      const first = ad.milestones[0];
      const reward = first ? formatMoney(first.reward) : '';
      return s.asking
        ? { ...s, reply: `Nothing earned yet. Finish the ad and ${reward} is yours.` }
        : { ...s, message: `Nothing earned yet. Finish the ad for ${reward}.` };
    }
    case 'openAsk':
      return { ...s, asking: true, reply: null };
    case 'closeAsk':
      return { ...s, asking: false, reply: null };
    case 'reply':
      return { ...s, reply: event.text };
  }
}

/** The line under the robot. */
export function robotLine(ad: Ad, s: Session): string {
  if (s.blocked) return s.blocked.why;
  if (!s.ready) return 'Setting your rewards aside.';
  if (s.message) return s.message;
  if (s.checking) return s.checking.kind === 'more' ? 'Let me read that.' : 'One second, checking that.';
  const reward = ad.milestones[s.done] ? formatMoney(ad.milestones[s.done]!.reward) : '';
  if (adEnded(ad, s)) return s.done > 1 ? 'Ready when you are.' : `First ${formatMoney(earnedAfter(ad, 1))} earned. Ready for a question?`;
  switch (s.stage) {
    case 'watch':
      return s.done ? 'Enjoy it again. Nothing you’ve earned changes.' : 'Enjoy the ad. Your first reward fills as you watch.';
    case 'question':
      return askNow(ad, s)?.prompt ?? '';
    case 'rate':
      return askNow(ad, s)?.prompt ?? 'What did you honestly think of the ad?';
    case 'choice':
      return `One reward left, worth ${reward}. Or stop here.`;
    case 'more':
      return askNow(ad, s)?.prompt ?? '';
    case 'paid':
      return '';
  }
}
