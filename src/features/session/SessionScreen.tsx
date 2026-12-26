'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import styled, { css } from 'styled-components';
import { Art } from '@/components/Art';
import { Button } from '@/components/Button';
import { Icon } from '@/components/Icon';
import { Column, Screen, TopBar } from '@/components/Screen';
import type { Ad } from '@/data/ads';
import { AdGone } from '@/features/ads/AdGone';
import { earnedAfter, rewardsOf } from '@/features/ads/milestones';
import { useAd, useNextAd } from '@/features/ads/useAds';
import { useReadAloud } from '@/features/comfort/useReadAloud';
import { EarnedRing } from '@/features/ads/rings';
import { Robot } from '@/features/robot/Robot';
import { brand } from '@/lib/brand';
import { formatMoney } from '@/lib/money';
import { useCountUp } from '@/lib/useCountUp';
import { color, fit, motion, rem } from '@/theme';
import { AdPlayer } from './AdPlayer';
import { AskSheet } from './AskSheet';
import { Controls } from './Controls';
import { PaidView } from './PaidView';
import { robotLine } from './session';
import { useAdSession } from './useAdSession';

const Leave = styled.button`
  display: flex;
  align-items: center;
  gap: 8px;
  min-height: 44px;
  font-size: ${rem(16)};
  font-weight: 600;
`;

const Middle = styled.div`
  display: grid;
  flex: none;
  grid-template-columns: minmax(0, 1fr) ${fit(150, 200)} minmax(0, 1fr);
  height: ${fit(150, 200)};
`;

const Side = styled.div<{ $right?: boolean }>`
  position: relative;
  z-index: 1;
  padding-top: ${fit(30, 58)};
  color: ${color.textDim};
  font-size: ${rem(14)};
  text-align: ${({ $right }) => ($right ? 'right' : 'left')};
  white-space: nowrap;
`;

const Figure = styled.div<{ $pop?: boolean; $money?: boolean }>`
  color: ${({ $money }) => ($money ? color.moneySoft : color.white)};
  font-size: ${rem(30)};
  font-weight: 300;
  line-height: 1.1;
  letter-spacing: -0.05em;
  font-variant-numeric: tabular-nums;
  transform-origin: 0 50%;
  ${({ $pop }) =>
    $pop &&
    css`
      animation: ${motion.pop} 0.6s 0.35s ease-out;
    `}
`;

const Gem = styled(Art)<{ $flies: boolean }>`
  margin: 4px 0 0 10px;
  ${({ $flies }) =>
    $flies &&
    css`
      animation: ${motion.flyIn} 0.7s ease-out;
    `}
`;

const Ring = styled.div`
  position: relative;
`;

const Helper = styled(Robot)`
  position: absolute;
  left: 9%;
  top: 8%;
`;

const Line = styled.h1`
  display: flex;
  flex: none;
  align-items: center;
  justify-content: center;
  min-height: 56px;
  margin: ${fit(4, 12)} 0 ${fit(6, 14)};
  font-size: ${rem(22)};
  font-weight: 600;
  line-height: 1.24;
  text-align: center;

  span { text-wrap: balance; }
`;

const ControlArea = styled.div`
  flex: none;
  min-height: 114px;
`;

const Bottom = styled.div`
  display: flex;
  flex: none;
  gap: 10px;
  margin-top: auto;
  padding-top: ${fit(8, 22)};
`;

const AskButton = styled.button`
  display: flex;
  flex: none;
  align-items: center;
  justify-content: center;
  width: 58px;
  height: 58px;
  border-radius: 50%;
  background: rgba(255, 255, 255, 0.15);
  box-shadow: inset 0 0 0 1.5px rgba(255, 255, 255, 0.37);
  transition: transform 0.15s;

  &:active { transform: scale(0.96); }
`;

const PayMe = styled(Button)<{ $ready: boolean }>`
  ${({ $ready }) => !$ready && `background: rgba(255, 255, 255, 0.11); color: ${color.textDim}; box-shadow: none;`}
`;

/** Once it's open it stays open, even when the last reward takes it off their list. */
export function SessionScreen({ id }: { id: string }) {
  const found = useAd(id);
  const [ad, setAd] = useState(found);
  if (!ad && found) setAd(found);
  return ad ? <Playing offered={ad} /> : <AdGone />;
}

function Playing({ offered }: { offered: Ad }) {
  const router = useRouter();
  const { ad, session: s, send, stop, from } = useAdSession(offered);
  const nextAd = useNextAd(ad.id);
  // An answer a person still has to read isn't earned yet.
  const earned = earnedAfter(ad, s.held ? s.done - 1 : s.done);
  const shown = useCountUp(earned, 0);
  const next = ad.milestones[s.done];
  const line = robotLine(ad, s);
  useReadAloud(line);

  const paid = s.stage === 'paid';
  useEffect(() => {
    if (paid) stop();
  });

  if (paid) return <PaidView ad={ad} done={s.done} held={s.held} />;

  // Leaving with something earned goes through the receipt first, so nobody wonders where it went.
  const leaveFor = (href: string) => () => {
    if (s.done && !s.blocked) return send({ type: 'payMe' });
    stop();
    router.push(href);
  };

  return (
    <Screen>
      <Column>
        <TopBar>
          <Leave type="button" onClick={leaveFor('/app/dashboard')}>
            <Icon name="close" />
            Leave ad
          </Leave>
          <Leave type="button" onClick={leaveFor(nextAd)} style={{ color: color.textDim }}>
            Next ad
          </Leave>
        </TopBar>
        <AdPlayer ad={ad} watched={s.watched} playing={s.ready && !s.blocked && s.playing && !s.asking} controls={s.stage === 'watch'} onToggle={() => send({ type: 'togglePlay' })} run={s.run} from={from} send={send} />
        <Middle>
          <Side>
            Earned
            <Figure key={`amount-${s.done}`} $money $pop={s.celebrating} aria-hidden="true">
              {formatMoney(shown)}
            </Figure>
            {s.done > 0 && <Gem key={`gem-${s.done}`} name="gem" alt="" loading="eager" width={40} $flies={s.celebrating} />}
          </Side>
          <Ring>
            <EarnedRing rewards={rewardsOf(ad)} done={s.done} watched={s.watched / ad.seconds} />
            <Helper mood={s.celebrating ? 'happy' : 'idle'} says={line} width={164} label={`The ${brand} robot. Press it to play`} preload style={{ width: '82%' }} />
          </Ring>
          <Side $right>
            {next && (
              <>
                Next
                <Figure>{formatMoney(next.reward)}</Figure>
              </>
            )}
          </Side>
        </Middle>
        <Line aria-live="polite">
          <span>{line}</span>
        </Line>
        <ControlArea>
          <Controls ad={ad} session={s} send={send} />
        </ControlArea>
        <Bottom>
          <PayMe $ready={s.done > 0} onClick={() => send({ type: 'payMe' })}>
            {s.done ? `Pay me now, ${formatMoney(earned)}` : 'Pay me now'}
          </PayMe>
          <AskButton type="button" aria-label="Ask the AI" aria-haspopup="dialog" onClick={() => send({ type: 'openAsk' })}>
            <Icon name="microphone" size={26} />
          </AskButton>
        </Bottom>
      </Column>
      <AskSheet ad={ad} session={s} send={send} />
    </Screen>
  );
}
