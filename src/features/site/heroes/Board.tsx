'use client';

import Link from 'next/link';
import styled, { keyframes } from 'styled-components';
import { maxReward } from '@/features/ads/milestones';
import { formatMoney } from '@/lib/money';
import { color, rem } from '@/theme';
import { ads, byLength } from '../useWatching';
import { join, Live, Screen, tag, Top, type Show } from './shared';

const flip = keyframes`0% { transform: perspective(160px) rotateX(-90deg); } 60% { transform: perspective(160px) rotateX(24deg); } 100% { transform: none; }`;

const Words = styled.h1`
  position: absolute;
  inset: 64px 16px auto;
  font-family: var(--hero-board), monospace;
  font-size: min(9.6cqw, 5.4cqh);
  font-weight: 700;
  line-height: 1.02;
  letter-spacing: -0.06em;
`;

const Rows = styled.div`
  position: absolute;
  z-index: 2;
  inset: calc(76px + min(19.6cqw, 11cqh)) 10px auto;
  display: grid;
  gap: 2px;
  padding: 8px;
  border-radius: 12px;
  background: #0b1a22;
  color: ${color.shell};

  > p { display: flex; justify-content: space-between; padding: 0 2px 2px; font-size: ${rem(15)}; font-weight: 700; }
  > p span:nth-child(2) { flex: 1; margin-left: calc(16.05cqw - 1.9em); }
  button { display: flex; justify-content: space-between; align-items: center; height: 44px; }
  button[aria-pressed='true'] { color: ${color.money}; }
  button:focus-visible { outline-offset: -2px; }

  @container hero (max-height: 660px) { gap: 0; padding: 5px 8px; button { height: 36px; } }
`;

/** One letter on its own flap, with the hinge across the middle. */
const Flap = styled.span<{ $tall?: boolean }>`
  position: relative;
  display: grid;
  place-items: center;
  width: ${({ $tall }) => ($tall ? '10.2cqw' : '5.35cqw')};
  height: ${({ $tall }) => ($tall ? '16cqw' : '36px')};
  border-radius: 3px;
  background: #1c2b33;
  font-family: var(--hero-board), monospace;
  font-size: ${({ $tall }) => ($tall ? '12.5cqw' : 'min(5.8cqw, 26px)')};
  font-weight: 700;

  > span { animation: ${flip} 0.42s both; }
  &::after { content: ''; position: absolute; inset: 50% 0 auto; height: 1px; background: #0b1a22; }

  @container hero (max-height: 660px) { height: ${({ $tall }) => ($tall ? '13cqw' : '30px')}; }
`;

function Flaps({ text, tall }: { text: string; tall?: boolean }) {
  return [...text].map((c, i) => (
    <Flap key={i} $tall={tall} aria-hidden="true">
      <span key={c} style={{ animationDelay: `${i * 35}ms` }}>
        {c}
      </span>
    </Flap>
  ));
}

const Stand = styled(Live)`
  position: absolute;
  z-index: 3;
  right: -3cqw;
  bottom: 78px;
  width: min(66cqw, calc(100cqh - min(19.6cqw, 11cqh) - 452px));

  @container hero (max-height: 660px) { right: 0; width: 140px; bottom: 74px; }
`;

const Total = styled.div`
  position: absolute;
  z-index: 2;
  left: 14px;
  bottom: 96px;

  p { margin-bottom: 6px; font-size: ${rem(16)}; font-weight: 700; }
  div { display: grid; grid-template-columns: repeat(3, auto); gap: 3px; width: max-content; }
`;

const Foot = styled.div`
  position: absolute;
  z-index: 4;
  inset: auto 10px 12px;

  a { ${join} border-radius: 12px; background: ${color.money}; color: ${color.ink}; font-family: var(--hero-board), monospace; font-weight: 700; letter-spacing: -0.04em; }
`;

const cells = (text: string, size: number, end = false) => (end ? text.padStart(size) : text.padEnd(size));
/** The first word when the whole name is too long for the board. */
const short = (brand: string) => (brand.length > 8 ? brand.split(' ')[0]! : brand).toUpperCase();

export function Board({ show }: { show: Show }) {
  const { now, money, screen } = show;
  const total = tag(money);
  return (
    <Screen ref={show.space} $fill={color.slate} $ink={color.white}>
      <Top />
      <Words>
        Now paying
        <br />
        attention
      </Words>
      <Rows role="group" aria-label="Ads paying now">
        <p aria-hidden="true">
          <span>Secs</span>
          <span>Ad</span>
          <span>Pays you</span>
        </p>
        {[...byLength].reverse().map(({ seconds, index }) => {
          const ad = ads[index]!;
          return (
            <button key={ad.id} type="button" aria-pressed={index === now.ad} aria-label={`${ad.brand}, ${seconds} seconds, pays ${formatMoney(maxReward(ad))}`} onClick={() => show.pick(index)}>
              <Flaps text={`${cells(`${seconds}`, 2, true)} ${cells(short(ad.brand), 8)}${cells(tag(maxReward(ad)), 5, true)}`} />
            </button>
          );
        })}
      </Rows>
      <Total>
        <p>
          {screen.done} of {screen.parts} steps paid
        </p>
        <output aria-label={`${formatMoney(money)} so far`}>
          <div>
            <Flaps key={total.length > 3 ? 'long' : 'short'} tall text={total.length > 3 ? total.padEnd(6) : total.padEnd(3)} />
          </div>
        </output>
      </Total>
      <Stand show={show} />
      <Foot>
        <Link href="/join">Create my account</Link>
      </Foot>
    </Screen>
  );
}
