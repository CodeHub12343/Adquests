'use client';

import Link from 'next/link';
import styled, { keyframes } from 'styled-components';
import { maxReward } from '@/features/ads/milestones';
import { color, rem } from '@/theme';
import { byLength } from '../useWatching';
import { join, Live, Screen, tag, Top, type Show } from './shared';

const swap = keyframes`from { transform: translateY(0.4em) rotate(5deg); } to { transform: none; }`;

/** The robot says it, and the time is yours to choose. */
const Said = styled.h1`
  position: absolute;
  z-index: 3;
  inset: 70px 22px auto;
  font-family: var(--hero-sentence), serif;
  font-size: min(11.4cqw, 6.1cqh);
  font-weight: 400;
  line-height: 1.13;
  letter-spacing: -0.03em;
`;

const Pick = styled.label`
  position: relative;
  display: inline-block;
  padding: 0 0.62em 0.02em 0.16em;
  margin: 0 -0.03em;
  border-radius: 0.16em;
  background: ${color.ink};
  color: ${color.white};
  line-height: 1.08;
  white-space: nowrap;

  &:focus-within { outline: 3px solid ${color.ink}; outline-offset: 3px; }
  svg { position: absolute; right: 0.17em; top: 0.44em; width: 0.32em; height: 0.32em; }
  select { position: absolute; inset: -4px 0; width: 100%; opacity: 0; font-size: 16px; cursor: pointer; }
  option { color: #000; }
`;

const Pay = styled.output`
  display: inline-block;
  padding: 0 0.14em 0.02em;
  border-radius: 0.16em;
  background: ${color.money};
  line-height: 1.08;
  animation: ${swap} 0.35s cubic-bezier(0.3, 1.6, 0.5, 1);
`;

/** Cropped close, so it's talking to you rather than standing over there. */
const Stand = styled(Live)`
  position: absolute;
  z-index: 1;
  right: -4cqw;
  bottom: 86px;
  width: min(128cqw, calc((65.5cqh - 164px) * 1.45));
  transform: translateY(25%);
`;

const Foot = styled.div`
  position: absolute;
  z-index: 4;
  inset: auto 0 0;
  padding: 14px 22px 16px;
  background: ${color.ink};
  color: ${color.white};

  a { ${join} border-radius: 14px; background: ${color.white}; color: ${color.ink}; font-family: var(--hero-sentence), serif; font-size: ${rem(22)}; }
`;

export function Sentence({ show }: { show: Show }) {
  const { ad, now } = show;
  const pay = tag(maxReward(ad));
  return (
    <Screen ref={show.space} $fill={color.lilac} $ink={color.ink}>
      <Top />
      <Said>
        Give me{' '}
        <Pick>
          {ad.seconds} seconds
          <svg viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M1.5 4 L6 8.5 L10.5 4" />
          </svg>
          <select aria-label="How long you have" value={now.ad} onChange={(e) => show.pick(Number(e.target.value))}>
            {byLength.map((l) => (
              <option key={l.seconds} value={l.index}>
                {l.seconds} seconds
              </option>
            ))}
          </select>
        </Pick>{' '}
        and your honest opinion. I’ll give you up to <Pay key={pay}>{pay}</Pay>
      </Said>
      <Stand show={show} />
      <Foot>
        <Link href="/join">Deal, sign me up</Link>
      </Foot>
    </Screen>
  );
}
