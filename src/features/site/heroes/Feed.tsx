'use client';

import Link from 'next/link';
import { useRef } from 'react';
import styled, { keyframes } from 'styled-components';
import { Art } from '@/components/Art';
import { maxReward } from '@/features/ads/milestones';
import { color, rem } from '@/theme';
import { palette } from '@/theme/tokens';
import { choices } from '../watching';
import { join, Live, Screen, tag, Top, type Show } from './shared';

const enter = keyframes`from { transform: translateX(70%) rotate(18deg); } to { transform: none; }`;
const drift = keyframes`0%, 100% { transform: rotate(-5deg); } 50% { transform: rotate(4deg) translateY(-10px); }`;
const fill = keyframes`from { transform: scaleX(0); } to { transform: none; }`;
const hit = keyframes`0% { transform: scale(0.3) rotate(-30deg); } 65% { transform: scale(1.2) rotate(6deg); } 100% { transform: none; }`;

/** The ad's own colour fills the page. Dark ones get white words. */
const inkOn = (paint: string) => (paint === palette.slate || paint === palette.brick ? palette.white : palette.ink);

const Bars = styled.div`
  position: absolute;
  z-index: 6;
  inset: 8px 14px auto;
  display: flex;
  gap: 5px;

  span { flex: 1; height: 5px; border-radius: 3px; background: color-mix(in srgb, currentColor 28%, transparent); overflow: clip; }
  span[data-done]::after, span[data-now]::after { content: ''; display: block; height: 100%; background: currentColor; transform-origin: 0 50%; }
  span[data-now]::after { animation: ${fill} 3.6s linear both; }
`;

const Title = styled.h1`
  position: absolute;
  z-index: 1;
  inset: 70px 18px auto;
  font-family: var(--hero-feed), sans-serif;
  font-weight: 400;
  font-size: min(12.6cqw, 7.2cqh);
  line-height: 1;
  letter-spacing: -0.04em;

  b { display: block; font-size: 2.35em; font-weight: 400; line-height: 0.95; letter-spacing: -0.07em; }
`;

const Product = styled.div`
  position: absolute;
  z-index: 2;
  right: -12cqw;
  top: 25cqh;
  animation: ${enter} 0.55s cubic-bezier(0.2, 0.9, 0.3, 1) both;

  > * { animation: ${drift} 5s ease-in-out infinite; }
  img { width: min(96cqw, 46cqh) !important; height: auto !important; }
`;

const Stand = styled(Live)`
  position: absolute;
  z-index: 3;
  left: -2cqw;
  bottom: 84px;
  width: min(72cqw, 42cqh);
  transition: transform 0.4s cubic-bezier(0.3, 1.3, 0.5, 1);

  /* Looks over the top of the question. */
  &[data-up] { transform: translateY(-86px); }
`;

/** What this ad has paid so far, one coin at a time. */
const Rail = styled.ol`
  position: absolute;
  z-index: 4;
  right: 14px;
  bottom: 100px;
  display: grid;
  gap: 8px;

  li { display: grid; place-items: center; width: 60px; height: 60px; border-radius: 50%; border: 3px solid currentColor; font-size: ${rem(17)}; font-weight: 800; letter-spacing: -0.03em; }
  @container hero (max-height: 660px) { gap: 5px; li { width: 50px; height: 50px; } }
  li[data-done] { border-color: ${color.money}; background: ${color.money}; color: ${color.ink}; animation: ${hit} 0.4s both; }
`;

const Question = styled.div`
  position: absolute;
  z-index: 5;
  inset: auto 14px 92px;
  padding: 16px;
  border-radius: 24px;
  background: ${color.white};
  color: ${color.ink};

  p { font-size: ${rem(19)}; font-weight: 800; line-height: 1.2; }
  div { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; margin-top: 12px; }
  button { min-height: 50px; border-radius: 14px; background: ${color.ink}; color: ${color.white}; font-size: ${rem(17)}; font-weight: 700; }
`;

const Foot = styled.div`
  position: absolute;
  z-index: 6;
  inset: auto 14px 14px;
  display: grid;
  grid-template-columns: 1fr auto;
  gap: 8px;

  a { ${join} border-radius: 29px; background: ${color.money}; color: ${color.ink}; font-weight: 800; }
  button { width: 58px; height: 58px; border-radius: 50%; background: ${color.ink}; color: ${color.white}; }
  svg { margin: auto; }
`;

export function Feed({ show }: { show: Show }) {
  const { ad, screen, doing, paid, wrong } = show;
  const from = useRef<number | null>(null);
  const asking = !paid && doing === 'question';
  const ink = inkOn(screen.fill);
  return (
    <Screen
      ref={show.space}
      $fill={screen.fill}
      $ink={ink}
      style={{ touchAction: 'pan-y' }}
      onPointerDown={(e) => (from.current = (e.target as Element).closest('button, a') ? null : e.clientX)}
      onPointerUp={(e) => {
        if (from.current !== null && Math.abs(e.clientX - from.current) > 50) show.another();
        from.current = null;
      }}
    >
      <Bars aria-hidden="true">
        {ad.milestones.map((m, i) => (
          <span key={ad.id + m.id} data-done={i < screen.done || undefined} data-now={(!paid && i === screen.done) || undefined} />
        ))}
      </Bars>
      <Top />
      <Title>
        This ad pays <b>{tag(maxReward(ad))}</b>
      </Title>
      <Product key={ad.id}>
        <div>
          <Art name={ad.art} alt={ad.alt} width={440} />
        </div>
      </Product>
      <Stand show={show} up={asking} />
      {asking ? (
        <Question>
          <p>{wrong ? 'Not quite. Have another go, it’s free.' : ad.question!.prompt}</p>
          <div data-answers="" role="group" aria-label="Answer for the robot">
            {choices(ad).map((o) => (
              <button key={o.id} type="button" onClick={() => show.answer(o.id)}>
                {o.label}
              </button>
            ))}
          </div>
        </Question>
      ) : (
        <Rail aria-label="What each step pays">
          {ad.milestones.map((m, i) => (
            <li key={ad.id + m.id} data-done={i < screen.done || undefined}>
              {tag(m.reward)}
            </li>
          ))}
        </Rail>
      )}
      <Foot>
        <Link href="/join">Start earning</Link>
        <button type="button" aria-label="Next ad" onClick={show.another}>
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M5 12 H19 M13 6 L19 12 L13 18" />
          </svg>
        </button>
      </Foot>
    </Screen>
  );
}
