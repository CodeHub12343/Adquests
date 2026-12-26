'use client';

import type { CSSProperties } from 'react';
import styled from 'styled-components';
import { Art } from '@/components/Art';
import { BalancePlanet } from '@/components/Planet';
import { Scene, sceneText } from '@/components/Scene';
import { planetById } from '@/data/planets';
import { useMember } from '@/features/account/useMember';
import { maxReward } from '@/features/ads/milestones';
import type { HomeAd } from '@/features/ads/useAds';
import { useTerms } from '@/features/pricing/TermsProvider';
import { useWallet } from '@/features/wallet/useWallet';
import { formatMoney, shortMoney } from '@/lib/money';
import { color, rem } from '@/theme';
import type { useOrbit } from './useOrbit';

const Space = styled.div`
  position: absolute;
  inset: 0;
  cursor: grab;
  touch-action: pan-y;
  user-select: none;

  &:active { cursor: grabbing; }
`;

const Middle = styled.div`
  position: absolute;
  left: 71px;
  top: 96px;
  z-index: 10;
  pointer-events: none;
`;

const Orbiter = styled.button`
  position: absolute;
  left: 0;
  top: 0;
  width: 132px;
  height: 132px;
  margin: -66px 0 0 -66px;
  border-radius: 50%;

  img { pointer-events: none; }

  /* Faraway ads are drawn small, so they get extra room to tap. */
  &::after { content: ''; position: absolute; inset: var(--room); }
`;

const Caption = styled.div`
  padding-top: 68px;
  color: ${color.textSoft};
  font-size: ${sceneText(15)};
  font-weight: 500;
`;

const Amount = styled.div<{ $long: boolean }>`
  margin-top: 2px;
  font-size: ${({ $long }) => rem($long ? 48 : 62)};
  font-weight: 200;
  line-height: ${({ $long }) => ($long ? 1.29 : 1)};
  letter-spacing: -0.04em;
  font-variant-numeric: tabular-nums;
`;

const Goal = styled.div`
  margin-top: 8px;
  color: ${color.moneySoft};
  font-size: ${sceneText(15)};
  font-weight: 600;
`;

type Props = { ads: readonly HomeAd[]; orbit: ReturnType<typeof useOrbit> };

export function AdOrbit({ ads, orbit }: Props) {
  const { first } = useTerms();
  const { balance, left, progress, withdrawn } = useWallet();
  const { planet } = useMember();
  const money = formatMoney(balance);

  return (
    <Scene width={390} height={456} min={0.7}>
      <Space {...orbit.handlers}>
        {ads.map((ad, i) => {
          const turn = ((i * 360) / ads.length + orbit.angle) * (Math.PI / 180);
          const depth = Math.cos(turn);
          const x = 195 + Math.sin(turn) * 160;
          const y = 252 + depth * 128 - Math.sin(turn) * 34;
          const inFront = depth >= 0;
          const scale = (0.68 + depth * 0.34) * ad.orbitScale;
          return (
            <Orbiter
              key={ad.id}
              type="button"
              onClick={() => orbit.pick(i)}
              aria-pressed={orbit.index === i}
              aria-label={`${ad.brand}, ${ad.seconds} seconds, earn up to ${formatMoney(maxReward(ad))}`}
              style={{
                transform: `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) scale(${scale.toFixed(3)})`,
                '--room': `${Math.min(0, Math.round(66 - 34 / scale))}px`,
                zIndex: Math.round(10 + depth * 8) + (inFront ? 1 : -1),
                opacity: depth < -0.2 ? 0.75 : 1,
              } as CSSProperties}
            >
              <Art
                name={ad.art}
                alt=""
                width={132}
                loading="eager"
                style={{ height: 132, objectFit: 'contain', filter: inFront ? 'none' : undefined }}
              />
            </Orbiter>
          );
        })}
        <Middle>
          <BalancePlanet size={248} ringRadius={146} progress={progress} look={planetById(planet)}>
            <Caption>Your balance</Caption>
            <Amount $long={money.length > 7}>{money}</Amount>
            <Goal>{withdrawn ? 'Yours to take out' : !balance ? `First cash-out at ${shortMoney(first)}` : left ? `${formatMoney(left)} to first cash-out` : 'Ready to cash out'}</Goal>
          </BalancePlanet>
        </Middle>
      </Space>
    </Scene>
  );
}
