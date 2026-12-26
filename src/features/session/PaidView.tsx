'use client';

import { useEffect, useRef } from 'react';
import styled from 'styled-components';
import { Art } from '@/components/Art';
import { ButtonLink } from '@/components/Button';
import { BalancePlanet } from '@/components/Planet';
import { Scene, sceneText } from '@/components/Scene';
import { Column, Screen } from '@/components/Screen';
import type { Ad } from '@/data/ads';
import { planetById } from '@/data/planets';
import { useMember } from '@/features/account/useMember';
import { doneLabel, earnedAfter } from '@/features/ads/milestones';
import { useTerms } from '@/features/pricing/TermsProvider';
import { reachedPath } from '@/features/ranks/paths';
import { useScore } from '@/features/ranks/useScore';
import { useWallet } from '@/features/wallet/useWallet';
import { formatMoney, shortMoney } from '@/lib/money';
import { useCountUp } from '@/lib/useCountUp';
import { color, fit, motion, rem } from '@/theme';

const Landed = styled.h1`
  color: ${color.textSoft};
  font-size: ${rem(18)};
  font-weight: 500;
  text-align: center;

  &:focus { outline: none; }

  span {
    display: block;
    color: ${color.moneySoft};
    font-size: ${rem(74)};
    font-weight: 200;
    line-height: 1.08;
    letter-spacing: -0.05em;
  }
`;

const Middle = styled.div`
  position: absolute;
  left: 30px;
  top: 30px;
`;

const Caption = styled.div`
  padding-top: 58px;
  color: ${color.textSoft};
  font-size: ${sceneText(15)};
  font-weight: 500;
`;

const Amount = styled.div<{ $long: boolean }>`
  font-size: ${({ $long }) => rem($long ? 42 : 52)};
  font-weight: 200;
  line-height: 1.1;
  letter-spacing: -0.04em;
  font-variant-numeric: tabular-nums;
`;

const Gem = styled(Art)<{ $order: number }>`
  position: absolute;
  animation: ${motion.flyIn} ${({ $order }) => 0.7 + $order * 0.2}s ease-out;
`;

const Receipt = styled.ul`
  margin: ${fit(8, 32)} 6px ${fit(8, 20)};
  font-size: ${rem(17)};
  font-weight: 500;

  li {
    display: flex;
    align-items: center;
    justify-content: space-between;
    min-height: ${fit(30, 38)};
  }
  b { color: ${color.moneySoft}; font-size: ${rem(19)}; font-weight: 600; }
  li[data-held] b { color: ${color.careful}; }
`;

const ToGo = styled.p`
  margin: auto 12px ${fit(14, 48)};
  color: ${color.textDim};
  font-size: ${rem(16)};
  line-height: 1.4;
  text-align: center;
  text-wrap: balance;
`;

const gemSpots = [[-8, 44], [206, 26], [214, 168], [-2, 176]] as const;

export function PaidView({ ad, done, held }: { ad: Ad; done: number; /** The last one is waiting for a person. */ held: boolean }) {
  const { first } = useTerms();
  const { balance, left, withdrawn } = useWallet();
  const { ready } = useScore();
  const paid = held ? done - 1 : done;
  const earned = earnedAfter(ad, paid);
  const rolling = useCountUp(balance, balance - earned);
  const { planet } = useMember();
  const heading = useRef<HTMLHeadingElement>(null);
  const money = formatMoney(rolling);

  useEffect(() => heading.current?.focus(), []);

  return (
    <Screen>
      <Column $top={54}>
        <Landed ref={heading} tabIndex={-1}>
          Landed in your wallet <span>+{formatMoney(earned)}</span>
        </Landed>
        <div style={{ height: fit(8, 36), flex: 'none' }} />
        <Scene width={260} height={260} min={0.72}>
          <div role="img" aria-label={`Balance ${formatMoney(balance)}${left && !withdrawn ? ` of the ${shortMoney(first)} needed for a first withdrawal` : ''}`}>
            <Middle>
              <BalancePlanet size={200} ringRadius={120} progress={withdrawn ? 1 : rolling / first} look={planetById(planet)}>
                <Caption>Your balance</Caption>
                <Amount $long={money.length > 7}>{money}</Amount>
              </BalancePlanet>
            </Middle>
            {gemSpots.slice(0, paid).map(([x, y], i) => (
              <Gem key={x} name="gem" alt="" loading="eager" width={58} $order={i} style={{ left: x, top: y }} />
            ))}
          </div>
        </Scene>
        <Receipt>
          {ad.milestones.slice(0, done).map((m, i) => (
            <li key={m.id} data-held={i >= paid || undefined}>
              {doneLabel(m)} <b>{formatMoney(m.reward)}</b>
            </li>
          ))}
        </Receipt>
        {held && <ToGo style={{ margin: '0 12px 14px', color: color.careful }}>A person is reading what you wrote. If it’s a real answer, good or bad, that {formatMoney(ad.milestones[done - 1]!.reward)} lands too.</ToGo>}
        <ToGo>{left ? `${formatMoney(left)} more and ${withdrawn ? 'you can take money out again' : 'your first bank withdrawal opens'}.` : withdrawn ? 'You can take it out whenever you like.' : 'Your first bank withdrawal is open.'}</ToGo>
        <ButtonLink href={ready ? reachedPath(ready) : '/app/dashboard'}>{ready ? 'See my new rank' : 'Find my next ad'}</ButtonLink>
      </Column>
    </Screen>
  );
}
