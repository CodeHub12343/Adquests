import { useEffect, useMemo, useReducer, useRef, useState } from 'react';
import type { Ad, Milestone } from '@/data/ads';
import { money } from '@/features/account/money';
import { api } from '@/lib/api';
import { prefersReducedMotion } from '@/lib/reducedMotion';
import { longestPreview, reduceSession, startSession, type Session, type SessionEvent } from './session';

const beat = 100;
const celebration = 1700;
const tryAgainAfter = 1500;
/** How often a real ad tells the server how far it's got. */
const checkInEvery = 4000;

type Started = { id: string; done: number; steps: Pick<Milestone, 'id' | 'reward'>[]; watched: number; asked: number };
type Checked = { landed: true; done: number; held?: true } | { landed: false; asked?: number; early?: true; again?: true };

/** Never reached the server, or it had a bad moment. Worth another try. */
const passing = (status: number) => status === 0 || status >= 500;

export function useAdSession(offered: Ad) {
  const [started, setStarted] = useState<Started | null>(null);
  /** The ad with the rewards that were promised when it started, whatever's changed since. */
  const ad = useMemo(() => (started ? { ...offered, milestones: offered.milestones.map((m) => ({ ...m, reward: started.steps.find((s) => s.id === m.id)?.reward ?? m.reward })) } : offered), [offered, started]);
  const [session, send] = useReducer((s: Session, e: SessionEvent) => reduceSession(ad, s, e), undefined, startSession);
  const { ready, blocked, checking } = session;
  const id = started?.id;
  const { real } = ad;

  useEffect(() => {
    if (ready || blocked) return;
    let left = false;
    void money<Started>('POST', '/api/ad-sessions', { ad: offered.id }).then((got) => {
      if (left) return;
      if (!got.ok) return send({ type: 'blocked', why: got.message, again: passing(got.status) });
      setStarted(got.data);
      send({ type: 'started', done: got.data.done, asked: got.data.asked, share: offered.real ? got.data.watched / offered.real.length : 0 });
    });
    return () => void (left = true);
  }, [offered.id, offered.real, ready, blocked]);

  useEffect(() => {
    if (prefersReducedMotion()) send({ type: 'pause' });
    const stopWhenHidden = () => document.hidden && send({ type: 'pause' });
    document.addEventListener('visibilitychange', stopWhenHidden);
    return () => document.removeEventListener('visibilitychange', stopWhenHidden);
  }, []);

  const running = ready && session.playing && !session.asking;
  useEffect(() => {
    // A real video says where it's got to by itself.
    if (!running || (real?.file && real.video)) return;
    const seconds = (beat / 1000) * (real?.file ? 1 : Math.max(1, ad.seconds / longestPreview));
    const timer = setInterval(() => send({ type: 'tick', seconds }), beat);
    return () => clearInterval(timer);
  }, [running, ad.seconds, real]);

  const reached = useRef(0);
  useEffect(() => void (reached.current = (session.watched / ad.seconds) * (real?.length ?? 0)));
  const counting = running && !!real?.file && session.done === 0;
  useEffect(() => {
    if (!counting || !id) return;
    // One that gets lost doesn't matter. The next carries on from the last one that arrived.
    const timer = setInterval(() => void api('POST', '/api/ad-sessions/watch', { id, at: reached.current }), checkInEvery);
    return () => clearInterval(timer);
  }, [counting, id]);

  // The server checks each step and pays for it at once, so closing the page straight after loses nothing.
  useEffect(() => {
    if (!checking || !id) return;
    let left = false;
    let timer: ReturnType<typeof setTimeout>;
    const ask = async () => {
      const got = await money<Checked>('POST', '/api/ad-sessions/step', { id, step: checking.step, value: checking.value });
      if (left) return;
      if (got.ok && !got.data.landed && got.data.early) return void (timer = setTimeout(ask, tryAgainAfter));
      if (got.ok) return send(got.data.landed ? { type: 'landed', done: got.data.done, held: got.data.held } : got.data.again ? { type: 'reword' } : got.data.asked !== undefined ? { type: 'nextQuestion', asked: got.data.asked } : { type: 'wrong' });
      if (got.code === 'over') return send({ type: 'blocked', why: got.message, again: false });
      // Nobody can press "watched it" again, so that one keeps trying by itself.
      const again = checking.kind === 'watch' && (got.code === 'early' || passing(got.status));
      if (got.code !== 'early') send({ type: 'failed', why: got.message, again });
      if (again) timer = setTimeout(ask, tryAgainAfter);
    };
    void ask();
    return () => {
      left = true;
      clearTimeout(timer);
    };
  }, [checking, id]);

  useEffect(() => {
    if (!session.next) return;
    const timer = setTimeout(() => send({ type: 'advance' }), celebration);
    return () => clearTimeout(timer);
  }, [session.next]);

  const ended = useRef(false);
  /** Tells the server they've stopped, so the rest goes back to the ad. If it never hears, it works that out in an hour. */
  const stop = () => {
    if (!id || ended.current) return;
    ended.current = true;
    void money('POST', '/api/ad-sessions/end', { id });
  };

  return { ad, session, send, stop, /** Seconds in, when they left halfway last time. */ from: started && !started.done ? started.watched : 0 };
}
