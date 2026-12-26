'use client';

import { useEffect, useReducer, useRef, useState } from 'react';
import styled, { css } from 'styled-components';
import { Art } from '@/components/Art';
import { formatMoney } from '@/lib/money';
import { color, motion, rem } from '@/theme';
import { night } from '../session/AdPlayer';
import { Actions, BigButton, BigLink } from './parts';
import { captionAt, practiceQuestion, practiceReward, practiceSeconds, practiceSteps, practise, ready, stepsDone } from './practice';
import { type, wide } from './size';

const Stage = styled.div`
  position: relative;
  min-height: ${wide(520, 46, 640)};
  overflow: hidden;
  border-radius: ${wide(30, 4, 56)};
  background: ${night.sky};

  &::after {
    content: '';
    position: absolute;
    inset: 0;
    border-radius: inherit;
    box-shadow: inset 0 0 0 2px rgba(255, 255, 255, 0.31);
    pointer-events: none;
  }
`;

const Road = styled.div<{ $moving: boolean }>`
  position: absolute;
  inset: 57.2% 0 0;
  background: repeating-linear-gradient(90deg, ${color.coral} 0 120px, transparent 120px 320px) 0 34% / 320px 5px repeat-x ${night.road};
  ${({ $moving }) =>
    $moving &&
    css`
      animation: ${motion.road} 0.7s linear infinite;
    `}
`;

const Car = styled(Art)`
  position: absolute;
  left: 50%;
  top: 24%;
  /* Moves further than the road behind it when the card leans. */
  translate: calc(var(--x, 0) * 26px) calc(var(--y, 0) * 10px);
  transition: transform 1.2s cubic-bezier(0.2, 0.8, 0.2, 1);

  :root[data-calm] & { transform: translateX(-50%) !important; }
  @media (prefers-reduced-motion: reduce) { transform: translateX(-50%) !important; }
`;

const Top = styled.div`
  position: absolute;
  inset: ${wide(18, 2.4, 34)} ${wide(20, 3, 44)} auto;
  display: flex;
  align-items: center;
  gap: 14px;

  > div { flex: 1; height: 8px; overflow: hidden; border-radius: 4px; background: rgba(255, 255, 255, 0.3); }
  > div > div { height: 8px; border-radius: 4px; background: ${color.money}; }
  > output { min-width: 86px; font-size: ${rem(28)}; font-weight: 700; text-align: right; font-variant-numeric: tabular-nums; }
`;

const Start = styled.div`
  position: absolute;
  inset: auto 0 ${wide(30, 4, 56)};
  text-align: center;

  p { margin: 14px 20px 0; font-size: ${rem(17)}; }
`;

const Caption = styled.p`
  position: absolute;
  inset: auto 20px ${wide(40, 5, 70)};
  font-size: ${type(26, 3.2, 46)};
  font-weight: 700;
  line-height: 1.1;
  text-align: center;
`;

const Ask = styled.div`
  position: absolute;
  inset: auto 0 0;
  padding: ${wide(24, 3, 40)} ${wide(20, 4, 56)} ${wide(26, 3.4, 48)};
  background: rgba(0, 0, 0, 0.88);
  text-align: center;

  h3 { font-size: ${type(26, 3, 42)}; font-weight: 700; line-height: 1.12; outline: none; }
  > div { display: flex; flex-wrap: wrap; justify-content: center; gap: 12px; margin-top: 22px; }
  > p { min-height: 27px; margin-top: 16px; }
`;

const Option = styled.button<{ $wrong?: boolean }>`
  min-width: 96px;
  min-height: 60px;
  padding: 0 26px;
  border-radius: 30px;
  background: ${({ $wrong }) => ($wrong ? '#7A2432' : color.white)};
  color: ${({ $wrong }) => ($wrong ? color.white : color.ink)};
  font-size: ${rem(20)};
  font-weight: 700;

  &:hover { filter: brightness(1.1); }
  &:active { transform: scale(0.97); }
`;

const Won = styled.div`
  position: absolute;
  inset: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 20px;
  background: rgba(0, 0, 0, 0.86);
  text-align: center;

  img { animation: ${motion.popIn} 0.6s ease-out; }
  > div:not(:last-child) { font-size: ${type(74, 9, 136)}; font-weight: 200; line-height: 1; letter-spacing: -0.05em; }
  > p { max-width: 420px; margin: 10px 0 26px; font-size: ${rem(20)}; outline: none; }
  > div:last-child { justify-content: center; gap: 14px; }
`;

const stars = [1, 2, 3, 4, 5];

/** A made-up ad anyone can try before joining. */
export function PracticeAd() {
  const [practice, act] = useReducer(practise, ready);
  const [seconds, setSeconds] = useState(0);
  const next = useRef<HTMLHeadingElement & HTMLParagraphElement>(null);
  const { stage, wrong } = practice;
  const playing = stage === 'playing';
  const done = stepsDone(practice);

  useEffect(() => {
    if (!playing) return;
    const started = performance.now();
    let frame = requestAnimationFrame(function tick(now) {
      const passed = Math.min(practiceSeconds, Math.max(0, (now - started) / 1000));
      setSeconds(passed);
      if (passed >= practiceSeconds) return act({ do: 'end' });
      frame = requestAnimationFrame(tick);
    });
    return () => cancelAnimationFrame(frame);
  }, [playing]);

  // The button someone just used disappears with each step, so the next thing to read takes its place.
  useEffect(() => {
    if (stage === 'asking' || stage === 'rating' || stage === 'done') next.current?.focus({ preventScroll: true });
  }, [stage]);

  const play = () => {
    setSeconds(0);
    act({ do: 'play' });
  };
  const filled = (step: number) => (done > step ? 1 : step === 0 && playing ? seconds / practiceSeconds : 0);

  return (
    <Stage>
      <Road aria-hidden="true" $moving={playing} />
      <Car
        name="car"
        alt="A small red electric car on a road at sunset"
        width={560}
        style={{
          width: 'min(560px, 82%)',
          height: 'auto',
          transform: playing ? `translateX(${(-62 + seconds * 4).toFixed(1)}%) scale(1.08)` : 'translateX(-50%)',
        }}
      />
      <Top>
        {Array.from({ length: practiceSteps }, (_, i) => (
          <div key={i}>
            <div style={{ width: `${filled(i) * 100}%` }} />
          </div>
        ))}
        <output>{formatMoney(done * practiceReward)}</output>
      </Top>
      {stage === 'ready' && (
        <Start>
          <BigButton onClick={play}>Play the practice ad</BigButton>
          <p>{practiceSeconds} seconds, then two questions</p>
        </Start>
      )}
      {playing && <Caption aria-live="polite">{captionAt(seconds)}</Caption>}
      {(stage === 'asking' || stage === 'rating') && (
        <Ask>
          <h3 key={stage} ref={next} tabIndex={-1}>
            {stage === 'asking' ? practiceQuestion.prompt : 'How was it? Be honest.'}
          </h3>
          <div>
            {stage === 'asking'
              ? practiceQuestion.options.map((o) => (
                  <Option key={o} type="button" $wrong={wrong === o} onClick={() => act({ do: 'answer', choice: o })}>
                    {o}
                  </Option>
                ))
              : stars.map((n) => (
                  <Option key={n} type="button" onClick={() => act({ do: 'rate' })}>
                    {n} {n === 1 ? 'star' : 'stars'}
                  </Option>
                ))}
          </div>
          <p aria-live="polite">{stage === 'rating' ? 'One star pays the same as five.' : wrong && 'Not quite. Have another go, it’s free.'}</p>
        </Ask>
      )}
      {stage === 'done' && (
        <Won>
          <Art name="gem" alt="" width={130} />
          <div>{formatMoney(practiceSteps * practiceReward)}</div>
          <p ref={next} tabIndex={-1}>
            That’s what a real one like this could pay. This one was practice.
          </p>
          <Actions>
            <BigLink href="/join">Earn for real</BigLink>
            <BigButton $tone="glass" onClick={play}>
              Play again
            </BigButton>
          </Actions>
        </Won>
      )}
    </Stage>
  );
}
