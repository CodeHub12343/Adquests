'use client';

import Link from 'next/link';
import { useState } from 'react';
import styled from 'styled-components';
import { Art } from '@/components/Art';
import { Button, ButtonLink } from '@/components/Button';
import { Icon } from '@/components/Icon';
import { Column, Screen, TopBar } from '@/components/Screen';
import { Sheet } from '@/components/Sheet';
import { useStanding } from '@/features/account/money';
import { useMember } from '@/features/account/useMember';
import type { Ad } from '@/data/ads';
import { formatMoney } from '@/lib/money';
import { color, fit, motion, rem } from '@/theme';
import { AdGone } from './AdGone';
import { maxReward, offerLabel, rewardsOf } from './milestones';
import { useAd } from './useAds';
import { whyThisAd } from './why';
import { OfferRing, RewardSlice } from './rings';

const Back = styled(Link)`
  display: flex;
  align-items: center;
  gap: 8px;
  min-height: 44px;
  font-size: ${rem(16)};
  font-weight: 600;
`;

const WhyButton = styled.button`
  min-height: 44px;
  color: ${color.textDim};
  font-size: ${rem(16)};
  font-weight: 600;
`;

const Product = styled.div`
  position: relative;
  flex: none;
  align-self: center;
  width: ${fit(170, 250)};
  height: ${fit(170, 250)};
  margin: ${fit(2, 8)} 0 ${fit(4, 10)};
`;

const Hanging = styled.div`
  position: absolute;
  inset: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  animation: ${motion.hang} 6s ease-in-out infinite;
`;

/** A first look at the business's own video or picture. */
const Peek = styled.div`
  display: flex;
  align-items: center;
  justify-content: center;
  width: 72%;
  height: 56%;

  video, img { max-width: 100%; max-height: 100%; border-radius: 14px; box-shadow: 0 0 0 1.5px rgba(255, 255, 255, 0.34); }
`;

const Headline = styled.h1`
  color: ${color.textSoft};
  font-size: ${rem(17)};
  font-weight: 500;
  text-align: center;

  span {
    display: block;
    color: ${color.moneySoft};
    font-size: ${rem(60)};
    font-weight: 200;
    line-height: 1.05;
    letter-spacing: -0.04em;
  }
`;

const Rewards = styled.ul`
  margin: ${fit(6, 13)} -8px 0;
`;

const Reward = styled.button<{ $on: boolean }>`
  display: flex;
  align-items: center;
  gap: 12px;
  width: 100%;
  min-height: ${fit(44, 48)};
  padding: 0 18px 0 12px;
  border-radius: 24px;
  background: ${({ $on }) => ($on ? 'rgba(255, 255, 255, 0.17)' : 'transparent')};
  font-size: ${rem(17)};
  font-weight: 500;
  text-align: left;
  transition: background-color 0.25s;

  span { flex: 1; }
  b { color: ${color.moneySoft}; font-size: ${rem(20)}; font-weight: 600; font-variant-numeric: tabular-nums; }
`;

const Promise = styled.p`
  margin: ${fit(8, 14)} 6px ${fit(12, 20)};
  color: ${color.textDim};
  font-size: ${rem(15)};
  line-height: 1.4;
  text-align: center;
  text-wrap: balance;
`;

const Start = styled(ButtonLink)`
  margin-top: auto;
`;

const Reason = styled.div`
  display: flex;
  align-items: center;
  gap: 14px;
  margin-bottom: 16px;
  font-size: ${rem(18)};
  font-weight: 500;
  line-height: 1.35;
`;

export function AdBriefScreen({ id }: { id: string }) {
  const ad = useAd(id);
  return ad ? <Brief ad={ad} /> : <AdGone />;
}

function Brief({ ad }: { ad: Ad }) {
  const { id } = ad;
  const member = useMember();
  const { today, dry } = useStanding();
  const [picked, setPicked] = useState(ad.milestones.length - 1);
  const [why, setWhy] = useState(false);
  const rewards = rewardsOf(ad);
  const tall = ad.scene === 'float';

  return (
    <Screen>
      <Column>
        <TopBar>
          <Back href="/app/dashboard">
            <Icon name="back" />
            Orbit
          </Back>
          <WhyButton type="button" aria-haspopup="dialog" onClick={() => setWhy(true)}>
            Why this ad?
          </WhyButton>
        </TopBar>
        <Product>
          <OfferRing rewards={rewards} picked={picked} />
          <Hanging>
            {ad.real?.file ? (
              <Peek>{ad.real.video ? <video src={`${ad.real.file}#t=1`} aria-label={ad.alt} preload="metadata" muted playsInline disablePictureInPicture tabIndex={-1} /> : <img src={ad.real.file} alt={ad.alt} />}</Peek>
            ) : (
              <Art name={ad.art} alt={ad.alt} width={262} preload style={tall ? { width: '78%', height: '70%', objectFit: 'contain' } : { width: '105%', height: 'auto', flex: 'none' }} />
            )}
          </Hanging>
        </Product>
        <Headline>
          {ad.brand} pays up to <span>{formatMoney(maxReward(ad))}</span>
        </Headline>
        <Rewards>
          {ad.milestones.map((m, i) => (
            <li key={m.id}>
              <Reward type="button" $on={picked === i} aria-pressed={picked === i} onClick={() => setPicked(i)}>
                <RewardSlice rewards={rewards} index={i} />
                <span>{offerLabel(ad, m)}</span>
                <b>{formatMoney(m.reward)}</b>
              </Reward>
            </li>
          ))}
        </Rewards>
        <Promise>{today.includes(id) ? 'You’ve been paid for this one. It’s back tomorrow.' : ad.real ? 'You can do this one once. Stop at any point and keep what you’ve earned. These amounts are locked once you start.' : 'Stop at any point and keep what you’ve earned. These amounts are locked once you start.'}</Promise>
        {today.includes(id) || dry.includes(id) ? (
          <Start href="/app/explore">{dry.includes(id) ? 'Taking a rest. See others' : 'Done today. See others'}</Start>
        ) : (
          <Start href={`/app/advertisements/${ad.id}/watch`}>Start the {ad.seconds}-second ad</Start>
        )}
      </Column>
      <Sheet open={why} onClose={() => setWhy(false)} label="Why this ad?">
        <Reason>
          <Art name="headOpen" alt="" width={72} style={{ flex: 'none' }} />
          <p>{whyThisAd(ad, member).long}</p>
        </Reason>
        <Button $tone="white" $height={54} $size={17} onClick={() => setWhy(false)}>
          Got it
        </Button>
      </Sheet>
    </Screen>
  );
}
