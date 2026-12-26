'use client';

import Link from 'next/link';
import styled from 'styled-components';
import { AppNav } from '@/components/AppNav';
import { Art } from '@/components/Art';
import { Button, ButtonLink } from '@/components/Button';
import { Icon } from '@/components/Icon';
import { Logo } from '@/components/Logo';
import { Column, Screen, TopBar } from '@/components/Screen';
import { Stars } from '@/components/Stars';
import { useStanding } from '@/features/account/money';
import { setPaused, useMember } from '@/features/account/useMember';
import { onHome, useAds } from '@/features/ads/useAds';
import { maxReward } from '@/features/ads/milestones';
import { useNews } from '@/features/news/useNews';
import { accountPaths } from '@/features/profile/paths';
import { formatMoney } from '@/lib/money';
import { color, fit, rem } from '@/theme';
import { AdOrbit } from './AdOrbit';
import { useOrbit } from './useOrbit';

const Top = styled(TopBar)`
  position: relative;
  z-index: 20;
  padding: 0 8px;
`;

const Shortcuts = styled.nav`
  display: flex;
  margin-right: -10px;

  a {
    position: relative;
    display: flex;
    align-items: center;
    justify-content: center;
    width: 44px;
    height: 44px;
    border-radius: 50%;
  }
`;

const Dot = styled.span`
  position: absolute;
  right: 8px;
  top: 8px;
  width: 11px;
  height: 11px;
  border-radius: 50%;
  background: ${color.money};
  box-shadow: 0 0 0 2.5px ${color.deep};
`;

/** Lets the orbit use the design's full 390px, past the column's side padding. */
const OrbitArea = styled.div`
  flex: 1 0 auto;
  display: flex;
  flex-direction: column;
  justify-content: center;
  margin: -12px -14px 0;
`;

const Lengths = styled.div`
  display: grid;
  flex: none;
  grid-template-columns: repeat(6, minmax(0, 1fr));
`;

const Length = styled.button<{ $on: boolean }>`
  height: 46px;
  border-radius: 23px;
  background: ${({ $on }) => ($on ? color.white : 'transparent')};
  color: ${({ $on }) => ($on ? color.ink : color.textDim)};
  font-size: ${rem(16)};
  font-weight: ${({ $on }) => ($on ? 800 : 600)};
  transition: background-color 0.25s, color 0.25s;
`;

const Card = styled.section`
  flex: none;
  margin: ${fit(6, 10)} 0 ${fit(4, 18)};
  padding: ${fit(14, 18)} 20px 18px;
  border-radius: 26px;
  background: ${color.sheet};
  box-shadow: inset 0 0 0 1px rgba(255, 255, 255, 0.24);
`;

const Offer = styled.div`
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
  min-height: 52px;
  margin-bottom: ${fit(12, 22)};
  color: ${color.textDim};
  font-size: ${rem(15)};

  h1 {
    margin-bottom: 5px;
    color: ${color.white};
    font-size: ${rem(23)};
    font-weight: 700;
    line-height: 1.1;
  }
`;

const Pay = styled.div`
  flex: none;
  font-size: ${rem(13)};
  text-align: right;

  b {
    display: block;
    color: ${color.moneySoft};
    font-size: ${rem(34)};
    font-weight: 300;
    line-height: 1;
    letter-spacing: -0.03em;
  }
`;

const stars = [[34, 150, 1.2], [352, 132, 1.6], [318, 196, 1], [66, 498, 1.4], [366, 494, 1.1], [22, 412, 1], [140, 122, 1]] as const;

/** Comes back to the same ad when someone returns Home. */
const lastAd = { index: 0 };

export function HomeScreen() {
  const member = useMember();
  const { rank, paused } = member;
  const ads = onHome(useAds(), member);
  const { today } = useStanding();
  const { unseen } = useNews();
  const orbit = useOrbit(ads.length, lastAd);
  const ad = ads[orbit.index] ?? ads[0];
  const steps = ad?.milestones.length ?? 0;

  return (
    <Screen>
      <Stars at={stars} />
      <Column $side={14} $top={40} $bottom={18}>
        <Top>
          <Logo />
          <Shortcuts aria-label="Shortcuts">
            <Link href="/app/explore" aria-label="Explore">
              <Icon name="search" size={24} />
            </Link>
            <Link href="/app/notifications" aria-label={unseen ? `Notifications, ${unseen} new` : 'Notifications'}>
              <Icon name="bell" />
              {unseen > 0 && <Dot />}
            </Link>
            <Link href="/app/profile" aria-label={`Profile, ${rank} rank`}>
              <Art name="smile" alt="" loading="eager" width={46} />
            </Link>
          </Shortcuts>
        </Top>
        <OrbitArea>
          <AdOrbit ads={paused ? [] : ads} orbit={orbit} />
        </OrbitArea>
        {paused ? (
          <Card>
            <Offer>
              <div>
                <h1>You’re on a break</h1>
                No ads and no messages. Your money stays yours.
              </div>
            </Offer>
            <Button $height={54} $size={18} onClick={() => setPaused(false)}>
              Wake me up
            </Button>
          </Card>
        ) : !ad ? (
          <Card>
            <Offer>
              <div>
                <h1>No ads for you right now</h1>
                New ones turn up all the time. Tell me more about you and more will fit.
              </div>
            </Offer>
            <ButtonLink href={accountPaths.about} $height={54} $size={18}>
              Tell me more
            </ButtonLink>
          </Card>
        ) : (
          <>
            <Lengths role="group" aria-label="How long is the ad?">
              {ads
                .map((a, i) => ({ seconds: a.seconds, i }))
                .sort((a, b) => a.seconds - b.seconds)
                .map(({ seconds, i }) => (
                  <Length key={seconds} type="button" $on={orbit.index === i} aria-pressed={orbit.index === i} aria-label={`${seconds} second ad`} onClick={() => orbit.goTo(i)}>
                    {seconds}s
                  </Length>
                ))}
            </Lengths>
            <Card>
              <Offer aria-live="polite">
                <div>
                  <h1>{ad.brand}</h1>
                  {ad.seconds} seconds, {steps} {steps === 1 ? 'reward' : 'rewards'}
                </div>
                <Pay>
                  {today.includes(ad.id) ? 'Done today' : 'Earn up to'} <b>{formatMoney(maxReward(ad))}</b>
                </Pay>
              </Offer>
              <ButtonLink href={`/app/advertisements/${ad.id}`} $height={54} $size={18}>
                See the rewards
              </ButtonLink>
            </Card>
          </>
        )}
        <AppNav />
      </Column>
    </Screen>
  );
}
