'use client';

import Link from 'next/link';
import { useRef, useState, type PointerEvent } from 'react';
import styled, { keyframes } from 'styled-components';
import { maxReward } from '@/features/ads/milestones';
import { formatMoney } from '@/lib/money';
import { prefersReducedMotion } from '@/lib/reducedMotion';
import { color, rem } from '@/theme';
import { join, Live, Screen, tag, Top, type Show } from './shared';

const sway = keyframes`0%, 100% { transform: rotateY(-9deg) rotateX(3deg) rotateZ(-1.5deg); } 50% { transform: rotateY(9deg) rotateX(-2deg) rotateZ(1.5deg); }`;

const Words = styled.h1`
  position: absolute;
  inset: 62px 20px auto;
  font-family: var(--hero-card), sans-serif;
  font-size: min(11.6cqw, 6.2cqh);
  font-weight: 800;
  font-stretch: 75%;
  line-height: 0.95;
  letter-spacing: -0.045em;
  text-align: center;
`;

const Space = styled.div`
  position: absolute;
  inset: calc(66px + min(24cqw, 13cqh)) 0 88px;
  display: grid;
  place-items: center;
  perspective: 900px;
`;

/** Leans towards your finger, and turns right over to show what each step pays. */
const Lean = styled.div<{ $over: boolean }>`
  height: min(100%, 128cqw);
  aspect-ratio: 0.7;
  transform: rotateX(calc(var(--y, 0) * -14deg)) rotateY(calc(var(--x, 0) * 18deg + ${({ $over }) => ($over ? 180 : 0)}deg));
  transform-style: preserve-3d;
  transition: transform 0.6s cubic-bezier(0.3, 1.2, 0.4, 1);

  > div { position: relative; width: 100%; height: 100%; transform-style: preserve-3d; animation: ${sway} 6s ease-in-out infinite; }
`;

const Face = styled.div<{ $back?: boolean }>`
  position: absolute;
  inset: 0;
  display: grid;
  grid-template-rows: auto minmax(0, 1fr) auto;
  gap: 8px;
  padding: 12px;
  border-radius: 20px;
  background: ${({ $back }) => ($back ? color.coral : color.money)};
  color: ${color.ink};
  font-family: var(--hero-card), sans-serif;
  font-stretch: 75%;
  backface-visibility: hidden;
  transform-style: preserve-3d;
  ${({ $back }) => $back && 'transform: rotateY(180deg); align-content: start; grid-template-rows: auto;'}

  h2 { display: flex; justify-content: space-between; align-items: baseline; font-size: ${rem(27)}; font-weight: 800; line-height: 1; letter-spacing: -0.03em; }
  li { display: flex; justify-content: space-between; padding: 9px 0; border-top: 2.5px solid ${color.ink}; font-size: ${rem(20)}; font-weight: 700; line-height: 1.15; }
  li[data-done] b::before { content: '✓ '; }
  > p { padding-top: 9px; border-top: 2.5px solid ${color.ink}; font-size: ${rem(18)}; font-weight: 600; line-height: 1.2; }
`;

const Picture = styled.div`
  position: relative;
  border-radius: 12px;
  background: ${color.sky};
  transform-style: preserve-3d;

  &::after { content: ''; position: absolute; inset: 62% 0 0; border-radius: 0 0 12px 12px; background: ${color.slate}; }
`;

/** Comes out past the edge of its own card. */
const Stand = styled(Live)`
  position: absolute;
  z-index: 2;
  left: 50%;
  bottom: -3%;
  width: 124%;
  transform: translateX(-47%) translateZ(46px);

  @container hero (max-height: 660px) { width: 100%; }
`;

const Stats = styled.dl`
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 6px;

  div { padding: 6px 10px 7px; border-radius: 10px; background: ${color.ink}; color: ${color.white}; }
  dt { font-size: ${rem(15)}; font-weight: 600; }
  dd { font-size: ${rem(23)}; font-weight: 800; line-height: 1; letter-spacing: -0.03em; white-space: nowrap; }
  @container hero (max-height: 660px) { div { padding: 5px 8px 6px; } dd { font-size: ${rem(20)}; } }
`;

const Foot = styled.div`
  position: absolute;
  z-index: 6;
  inset: auto 14px 14px;
  display: grid;
  grid-template-columns: 1fr auto;
  gap: 8px;
  font-family: var(--hero-card), sans-serif;

  a { ${join} border-radius: 14px; background: ${color.money}; color: ${color.ink}; font-size: ${rem(22)}; font-weight: 800; letter-spacing: -0.02em; }
  button { min-height: 58px; padding: 0 18px; border-radius: 14px; background: ${color.white}; color: ${color.ink}; font-size: ${rem(18)}; font-weight: 700; }
`;

const names = { watch: 'Watch it', question: 'Answer one question', rate: 'Rate it', more: 'Say a bit more' } as const;

export function Card({ show }: { show: Show }) {
  const { ad, screen, money } = show;
  const lean = useRef<HTMLDivElement>(null);
  const [over, setOver] = useState(false);
  const set = (x: number, y: number) => {
    lean.current?.style.setProperty('--x', x.toFixed(2));
    lean.current?.style.setProperty('--y', y.toFixed(2));
  };
  const follow = (e: PointerEvent<HTMLElement>) => {
    if (prefersReducedMotion()) return;
    const at = e.currentTarget.getBoundingClientRect();
    set(((e.clientX - at.left) / at.width) * 2 - 1, ((e.clientY - at.top) / at.height) * 2 - 1);
  };
  return (
    <Screen ref={show.space} $fill={color.deep} $ink={color.white} onPointerMove={follow} onPointerLeave={() => set(0, 0)} onPointerUp={(e) => e.pointerType !== 'mouse' && set(0, 0)}>
      <Top />
      <Words>Your honest opinion is a rare card</Words>
      <Space>
        <Lean ref={lean} $over={over}>
          <div>
            <Face aria-hidden={over || undefined}>
              <h2>
                Ad watcher <span>{tag(maxReward(ad))}</span>
              </h2>
              <Picture>
                <Stand show={show} />
              </Picture>
              <Stats>
                <div>
                  <dt>Eyes on for</dt>
                  <dd>{ad.seconds} seconds</dd>
                </div>
                <div>
                  <dt>Earned so far</dt>
                  <dd>{formatMoney(money)}</dd>
                </div>
              </Stats>
            </Face>
            <Face $back aria-hidden={!over || undefined}>
              <h2>
                {ad.brand} <span>{tag(maxReward(ad))}</span>
              </h2>
              <ol>
                {ad.milestones.map((m, i) => (
                  <li key={m.id} data-done={i < screen.done || undefined}>
                    {names[m.kind]} <b>{tag(m.reward)}</b>
                  </li>
                ))}
              </ol>
              <p>Special power: stop after any step and keep what you’ve earned.</p>
            </Face>
          </div>
        </Lean>
      </Space>
      <Foot>
        <Link href="/join">Join free</Link>
        <button type="button" aria-pressed={over} onClick={() => setOver(!over)}>
          Turn it over
        </button>
      </Foot>
    </Screen>
  );
}
