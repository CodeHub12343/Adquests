'use client';

import Link from 'next/link';
import styled, { keyframes } from 'styled-components';
import { Art } from '@/components/Art';
import { color, motion, rem } from '@/theme';
import { choices } from '../watching';
import { join, Live, Screen, tag, Top, type Show } from './shared';

const boom = keyframes`0% { transform: scale(0.4) rotate(-20deg); } 60% { transform: scale(1.14) rotate(5deg); } 100% { transform: none; }`;

/** The panels, drawn as slanted shapes with thick ink lines. Each number is a share of the page. */
const Panels = styled.svg`
  position: absolute;
  inset: 58px 0 84px;
  width: 100%;
  height: calc(100% - 142px);

  path { stroke: ${color.ink}; stroke-width: 5; stroke-linejoin: round; vector-effect: non-scaling-stroke; }
`;

const Area = styled.div`
  position: absolute;
  inset: 58px 0 84px;
`;

const Caption = styled.p`
  position: absolute;
  z-index: 4;
  padding: 5px 11px 6px;
  border: 3px solid ${color.ink};
  background: ${color.money};
  font-family: var(--hero-comic), sans-serif;
  font-size: ${rem(21)};
  line-height: 1.1;
  letter-spacing: 0.02em;
`;

const Product = styled.div`
  position: absolute;
  z-index: 1;
  right: 5cqw;
  top: 1cqh;
  display: grid;
  place-items: center;
  width: 44cqw;
  height: 20cqh;
  animation: ${motion.bobSmall} 3s ease-in-out infinite;

  img { width: auto !important; height: auto !important; max-width: 100%; max-height: 100%; }
`;

const Stand = styled(Live)`
  position: absolute;
  z-index: 3;
  left: 50%;
  bottom: 21%;
  width: min(84cqw, 43cqh);
  transform: translateX(-46%);
`;

const Balloon = styled.div`
  position: absolute;
  z-index: 5;
  left: 14px;
  top: 18.5%;
  max-width: min(78cqw, 300px);
  padding: 10px 15px 12px;
  border: 4px solid ${color.ink};
  border-radius: 26px;
  background: ${color.white};
  font-family: var(--hero-comic), sans-serif;
  font-size: ${rem(24)};
  line-height: 1.08;
  letter-spacing: 0.02em;
  text-wrap: balance;
  transform-origin: 30% 120%;
  animation: ${motion.popOut} 0.35s cubic-bezier(0.3, 1.5, 0.5, 1) both;

  &::after { content: ''; position: absolute; left: 44px; bottom: -14px; width: 20px; height: 20px; border: solid ${color.ink}; border-width: 0 4px 4px 0; background: ${color.white}; transform: rotate(45deg) skew(12deg, 12deg); }
  @container hero (max-height: 660px) { &:has([data-answers]) { top: 2%; } }
  p { position: relative; z-index: 1; }
  div { position: relative; z-index: 1; display: flex; gap: 7px; margin: 8px 0 3px; }
  button { flex: 1; min-height: 44px; padding: 0 12px; border: 3px solid ${color.ink}; border-radius: 12px; background: ${color.sky}; white-space: nowrap; }
`;

const Noise = styled.h1`
  position: absolute;
  z-index: 4;
  left: 18px;
  bottom: 3.4%;
  font-family: var(--hero-comic), sans-serif;
  font-size: min(17.5cqw, 9.4cqh);
  font-weight: 400;
  line-height: 0.9;
  letter-spacing: 0.01em;
  color: ${color.white};
  -webkit-text-stroke: 9px ${color.ink};
  paint-order: stroke fill;
  transform: rotate(-6deg);
`;

const Burst = styled.output`
  position: absolute;
  z-index: 5;
  right: 8px;
  bottom: -1%;
  display: grid;
  place-items: center;
  width: min(34cqw, 19cqh);
  aspect-ratio: 1;
  font-family: var(--hero-comic), sans-serif;
  font-size: min(12cqw, 6.6cqh);
  animation: ${boom} 0.45s both;

  svg { position: absolute; inset: 0; }
  span { position: relative; }
`;

const Foot = styled.div`
  position: absolute;
  z-index: 6;
  inset: auto 14px 14px;

  a { ${join} border-radius: 12px; border: 4px solid ${color.ink}; background: ${color.money}; font-family: var(--hero-comic), sans-serif; font-size: ${rem(27)}; letter-spacing: 0.03em; }
`;

/** A star with sharp, uneven points. */
const spikes = Array.from({ length: 28 }, (_, i) => {
  const r = i % 2 ? 34 : i % 4 ? 47 : 42;
  const at = (i / 28) * Math.PI * 2;
  return `${(50 + Math.cos(at) * r).toFixed(1)},${(50 + Math.sin(at) * r).toFixed(1)}`;
}).join(' ');

export function Comic({ show }: { show: Show }) {
  const { ad, doing, paid, wrong, right, money, screen, now } = show;
  const asking = doing === 'question' && now.answer === null;
  const answered = ad.question?.options.find((o) => o.id === now.answer);
  const says = wrong ? 'Hmm. One more go!' : right ? `${answered?.label}! Easy!` : doing === undefined ? 'All mine!' : paid ? 'I could stop now and keep it!' : doing === 'watch' ? `Ooh, ${ad.brand}!` : doing === 'rate' ? 'Four stars. Honest!' : 'And another thing…';
  return (
    <Screen ref={show.space} $fill={color.shell} $ink={color.ink}>
      <Top />
      <Panels viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
        <defs>
          <pattern id="dots" width="4.4" height="2.4" patternUnits="userSpaceOnUse">
            <ellipse cx="1.1" cy="0.6" rx="0.75" ry="0.41" fill={color.white} opacity="0.5" />
            <ellipse cx="3.3" cy="1.8" rx="0.75" ry="0.41" fill={color.white} opacity="0.5" />
          </pattern>
        </defs>
        <path d="M3 1 H97 V20 L3 25 Z" fill={color.sky} />
        <path d="M3 27 L97 22 V73 L3 77 Z" fill={color.lilac} />
        <path d="M3 27 L97 22 V73 L3 77 Z" fill="url(#dots)" />
        <path d="M3 79 L97 75 V99 H3 Z" fill={color.coral} />
      </Panels>
      <Area>
        <Caption style={{ left: 18, top: 14 }}>One {ad.seconds}-second ad…</Caption>
        <Product key={ad.id}>
          <Art name={ad.art} alt={ad.alt} width={220} />
        </Product>
        <Stand show={show} />
        <Balloon key={`${screen.step}`}>
          {asking ? (
            <>
              <p>{ad.question!.prompt}</p>
              <div data-answers="" role="group" aria-label="Answer for the robot">
                {choices(ad).map((o) => (
                  <button key={o.id} type="button" onClick={() => show.answer(o.id)}>
                    {o.label}
                  </button>
                ))}
              </div>
            </>
          ) : (
            <p>{says}</p>
          )}
        </Balloon>
        <Noise aria-label="Watch ads, get paid">
          Ka-
          <br />
          ching!
        </Noise>
        <Burst key={money} aria-label={`${tag(money)} so far`}>
          <svg viewBox="0 0 100 100" aria-hidden="true">
            <polygon points={spikes} fill={color.white} stroke={color.ink} strokeWidth="3.4" strokeLinejoin="round" />
          </svg>
          <span>{money ? tag(money) : '$0'}</span>
        </Burst>
      </Area>
      <Foot>
        <Link href="/join">Join free!</Link>
      </Foot>
    </Screen>
  );
}
