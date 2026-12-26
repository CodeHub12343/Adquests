'use client';

import Link from 'next/link';
import styled, { css, keyframes } from 'styled-components';
import { Art } from '@/components/Art';
import { maxReward } from '@/features/ads/milestones';
import { formatMoney } from '@/lib/money';
import { color, rem } from '@/theme';
import { ads, byLength } from '../useWatching';
import { join, Live, Screen, tag, Top, type Show } from './shared';

const nudge = keyframes`0% { transform: none; } 30% { transform: translateY(-8px) scale(1.1) rotate(-6deg); } 60% { transform: translateY(2px) scale(1.18) rotate(5deg); } 100% { transform: scale(1.14); }`;

const Sign = styled.h1`
  position: absolute;
  inset: 62px 12px auto;
  font-family: var(--hero-vending), sans-serif;
  font-size: min(10.4cqw, 6cqh);
  font-weight: 400;
  line-height: 0.98;
  letter-spacing: -0.03em;
  text-align: center;
`;

const Window = styled.div`
  position: absolute;
  inset: calc(72px + min(20.4cqw, 11.8cqh)) 12px auto;
  display: grid;
  grid-template: repeat(2, minmax(0, 1fr)) / repeat(3, minmax(0, 1fr));
  height: 42cqh;

  @container hero (max-height: 660px) { height: 37cqh; img { max-height: 9.4cqh !important; } }
  padding: 6px 6px 0;
  border: 7px solid ${color.shell};
  border-radius: 18px;
  background: ${color.ink};
`;

const Slot = styled.button<{ $on: boolean }>`
  position: relative;
  display: grid;
  place-items: end center;
  padding-bottom: 36px;
  border-bottom: 6px solid ${color.shell};
  border-radius: 10px 10px 0 0;
  ${({ $on }) => $on && css`background: ${color.raised};`}

  img { width: auto !important; height: auto !important; max-width: 86%; max-height: 13.2cqh; ${({ $on }) => $on && css`animation: ${nudge} 0.5s both;`} }
  span { position: absolute; bottom: 4px; padding: 1px 9px 2px; border-radius: 6px; background: ${color.money}; color: ${color.ink}; font-family: var(--hero-vending), sans-serif; font-size: ${rem(17)}; }
  &:focus-visible { outline-offset: -3px; }
`;

/** The machine's little screen. */
const Display = styled.output`
  position: absolute;
  z-index: 2;
  left: 12px;
  bottom: 158px;
  width: 41cqw;
  padding: 9px 12px 11px;
  border-radius: 12px;
  background: ${color.ink};
  color: #b9ec32;
  font-family: var(--hero-vending), sans-serif;
  line-height: 1.05;

  @container hero (max-height: 660px) { bottom: 92px; }
  small { display: block; margin-bottom: 4px; color: ${color.white}; font-family: var(--font-exo), sans-serif; font-size: ${rem(15)}; font-weight: 700; }
  b { font-size: min(8.4cqw, ${rem(33)}); font-weight: 400; letter-spacing: -0.04em; }
`;

const Tray = styled.div`
  position: absolute;
  left: 12px;
  bottom: 92px;
  width: 41cqw;
  height: 54px;
  padding: 0 12px;
  display: grid;
  align-content: center;
  border-radius: 12px;
  background: ${color.brick};
  color: ${color.white};
  font-size: ${rem(15)};
  font-weight: 700;
  line-height: 1.15;

  @container hero (max-height: 660px) { display: none; }
`;

const Stand = styled(Live)`
  position: absolute;
  z-index: 3;
  right: -3cqw;
  bottom: 74px;
  width: min(58cqw, 34cqh);

  @container hero (max-height: 660px) { width: 29cqh; }
`;

const Foot = styled.div`
  position: absolute;
  z-index: 4;
  inset: auto 12px 12px;

  a { ${join} border-radius: 14px; background: ${color.money}; font-family: var(--hero-vending), sans-serif; font-size: ${rem(19)}; }
`;

export function Vending({ show }: { show: Show }) {
  const { now, ad, money } = show;
  return (
    <Screen ref={show.space} $fill={color.coral} $ink={color.ink}>
      <Top />
      <Sign>
        Pick an ad.
        <br />
        It pays you.
      </Sign>
      <Window role="group" aria-label="Ads to pick from">
        {[...byLength].reverse().map(({ seconds, index }) => {
          const each = ads[index]!;
          return (
            <Slot key={each.id} type="button" $on={index === now.ad} aria-pressed={index === now.ad} aria-label={`${each.brand}, ${seconds} seconds, pays you ${formatMoney(maxReward(each))}`} onClick={() => show.pick(index)}>
              <Art name={each.art} alt="" width={130} />
              <span>+{tag(maxReward(each))}</span>
            </Slot>
          );
        })}
      </Window>
      <Display>
        <small>{ad.brand}</small>
        <b>{formatMoney(money)}</b>
      </Display>
      <Tray>Stop early, keep your change</Tray>
      <Stand show={show} />
      <Foot>
        <Link href="/join">Create my account</Link>
      </Foot>
    </Screen>
  );
}
