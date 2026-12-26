'use client';

import { useState } from 'react';
import styled from 'styled-components';
import { Art } from '@/components/Art';
import { useTerms } from '@/features/pricing/TermsProvider';
import { Robot } from '@/features/robot/Robot';
import { formatMoney, shortMoney } from '@/lib/money';
import { color, motion, rem } from '@/theme';
import { BigButton, Heading, Section, Two } from '../parts';
import { narrow, type, wide } from '../size';
import { coinsFor, nextPay, startAt } from './climb';

const most = 10;
/** One coin's height, as a share of the picture's width. */
const thick = 5.4;
const base = 6;

const Money = styled.output`
  display: block;
  margin-top: 22px;
  font-size: ${type(70, 9.6, 146)};
  font-weight: 200;
  line-height: 1;
  letter-spacing: -0.06em;
  font-variant-numeric: tabular-nums;
`;

const Next = styled.p`
  max-width: 440px;
  min-height: 4.2em;
  margin: 12px 0 20px;
  font-size: ${type(18, 1.6, 22)};
  line-height: 1.4;
`;

const Scene = styled.div`
  container-type: inline-size;
  width: 100%;
  max-width: 540px;
  margin: 0 auto;

  ${narrow} { max-width: 310px; margin-top: -20px; }
  > div { position: relative; height: 106cqw; }
`;

const Line = styled.div`
  position: absolute;
  left: 0;
  right: 0;
  bottom: ${base + most * thick}cqw;
  border-top: 3px dashed ${color.white};

  b { position: absolute; left: 0; bottom: 6px; font-size: ${rem(26)}; font-weight: 800; line-height: 1; letter-spacing: -0.03em; }
  img { position: absolute; right: 0; bottom: 0; transform-origin: 50% 100%; }
  img[data-open] { animation: ${motion.nod} 0.8s ease-in-out 2; }
`;

/** A flat top and a darker edge. */
const Coin = styled.i`
  position: absolute;
  left: 27cqw;
  width: 40cqw;
  height: ${thick + 8}cqw;
  border-radius: 20cqw / 4cqw;
  background: ${color.moneyDim};
  animation: ${motion.swapIn} 0.4s cubic-bezier(0.3, 1.3, 0.5, 1);

  &::before { content: ''; position: absolute; inset: 0 0 auto; height: 8cqw; border-radius: 50%; background: ${color.money}; }
  &::after { content: ''; position: absolute; inset: 1.4cqw 4cqw auto; height: 5.2cqw; border-radius: 50%; border: 0.7cqw solid ${color.moneyDim}; }
`;

const Rider = styled.div`
  position: absolute;
  z-index: 20;
  left: 47cqw;
  width: 46cqw;
  transform: translateX(-50%);
  transition: bottom 0.55s cubic-bezier(0.3, 1.45, 0.5, 1);
`;

/** Each finished ad slides coins under the robot's feet, until it's level with the bank. */
export function FirstWithdrawal() {
  const { first } = useTerms();
  const [pays, setPays] = useState<readonly number[]>([]);
  const have = pays.reduce((a, b) => a + b, startAt(first));
  const there = have >= first;
  const coins = coinsFor(have, first, most);
  const last = pays.at(-1);

  return (
    <Section $top={wide(76, 12, 180)}>
      <Two>
        <div>
          <Heading>
            Your first <b>{shortMoney(first)}</b>
          </Heading>
          <Money aria-live="polite">{formatMoney(have)}</Money>
          <Next>
            {there
              ? 'That’s the line! A quick ID check, then it goes to your bank or debit card. After this one, smaller amounts are fine.'
              : last
                ? `+${shortMoney(last)}. ${shortMoney(first - have)} to go. This is sped up: most ads pay less, so the real thing takes longer.`
                : `The first time you take money out, you need ${shortMoney(first)}. Finish some ads and give me a lift.`}
          </Next>
          <BigButton type="button" onClick={() => setPays(there ? [] : [...pays, nextPay(have, pays.length, first)])}>
            {there ? 'Start again' : 'Finish an ad'}
          </BigButton>
        </div>
        <Scene>
          <div>
            <Line>
              <b>{shortMoney(first)}</b>
              <Art name="bank" alt="" width={170} style={{ width: '28cqw', height: 'auto' }} data-open={there || undefined} />
            </Line>
            {Array.from({ length: coins }, (_, i) => (
              <Coin key={i} style={{ bottom: `${base - 8 + i * thick}cqw`, zIndex: i }} />
            ))}
            <Rider style={{ bottom: `${base - 4.6 + coins * thick - 3}cqw` }}>
              <Robot mood={there ? 'thumbsUp' : 'happy'} says={formatMoney(have)} trick={{ name: there ? 'dance' : 'giggle', turn: pays.length }} width={260} style={{ width: '100%' }} />
            </Rider>
          </div>
        </Scene>
      </Two>
    </Section>
  );
}
