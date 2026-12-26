'use client';

import Link from 'next/link';
import { useState } from 'react';
import styled from 'styled-components';
import { AppNav } from '@/components/AppNav';
import { Art } from '@/components/Art';
import { ButtonLink } from '@/components/Button';
import { Scene } from '@/components/Scene';
import { Column, Screen, TopBar } from '@/components/Screen';
import { Stars } from '@/components/Stars';
import { ladder, rankPlace, ranks } from '@/data/ranks';
import { useMember } from '@/features/account/useMember';
import { useTerms } from '@/features/pricing/TermsProvider';
import { color, fit, motion, rem } from '@/theme';
import { useCarousel } from './useCarousel';
import { reachedPath } from './paths';
import { useScore } from './useScore';
import { payRange, standing } from './words';

const spacing = 158;

const Light = styled.div`
  position: absolute;
  inset: 0;
  z-index: -1;
  transition: background-color 0.5s;

  :root[data-contrast] & { display: none; }
`;

const Paths = styled.svg`
  position: absolute;
  left: 50%;
  top: 0;
  z-index: -1;
  margin-left: -195px;
  overflow: visible;
  fill: none;
  pointer-events: none;
`;

const Heading = styled.h1`
  font-size: ${rem(22)};
  font-weight: 800;
  font-style: italic;
`;

const FriendLink = styled(Link)`
  display: flex;
  align-items: center;
  min-height: 44px;
  color: ${color.textSoft};
  font-size: ${rem(16)};
  font-weight: 600;

  &:hover { color: ${color.white}; }
`;

const Stage = styled.div`
  position: absolute;
  inset: 0;
  cursor: grab;
  touch-action: pan-y;
  user-select: none;

  &:active { cursor: grabbing; }
`;

const Badge = styled.div`
  position: absolute;
  left: 0;
  top: 0;
  width: 236px;
  height: 236px;
  margin: -118px 0 0 -118px;
  pointer-events: none;

  img { animation: ${motion.float} 6s ease-in-out infinite; transition: filter 0.4s; }
`;

const Words = styled.div`
  min-height: ${rem(164)};
  text-align: center;

  h2 { font-size: ${rem(54)}; font-weight: 800; font-style: italic; line-height: 1; letter-spacing: -0.03em; }
  strong { display: block; margin: 10px 0 6px; color: ${color.moneySoft}; font-size: ${rem(22)}; font-weight: 500; }
  p { color: ${color.textSoft}; font-size: ${rem(17)}; line-height: 1.35; }
  p + p { margin-top: ${fit(6, 12)}; color: ${color.white}; font-weight: 700; }
`;

const Picks = styled.div`
  display: grid;
  grid-template-columns: repeat(6, minmax(0, 1fr));
  margin: ${fit(6, 14)} -6px 0;

  button {
    display: flex;
    align-items: center;
    justify-content: center;
    height: 56px;
    border-radius: 28px;
    transition: background-color 0.2s;
  }
  button:hover { background: rgba(255, 255, 255, 0.074); }
  button[aria-pressed='true'] { background: rgba(255, 255, 255, 0.16); }
  button[data-closed] img { opacity: 0.6; filter: saturate(0.35); }
`;

const Note = styled.p`
  margin: ${fit(4, 10)} 0 ${fit(8, 24)};
  color: ${color.textDim};
  font-size: ${rem(14)};
  text-align: center;
`;

const stars = [[46, 136, 1.5], [338, 122, 1.2], [110, 344, 1], [300, 356, 1.4]] as const;

export function RanksScreen() {
  const { rank, reached } = useMember();
  const { total, skills, ready } = useScore();
  const { scores } = useTerms();
  const [now] = useState(() => new Date());
  const levels = ladder(scores);
  const here = rankPlace(rank);
  const badges = useCarousel(ranks.length, here, spacing);
  const level = levels[badges.index] ?? levels[0]!;

  return (
    <Screen>
      <Light style={{ backgroundColor: level.tint }} />
      <Paths width="390" height="420" viewBox="0 0 390 420" aria-hidden="true">
        <circle cx="195" cy="720" r="470" stroke="rgba(255, 255, 255, 0.28)" strokeWidth="2" strokeDasharray="1 9" strokeLinecap="round" />
        <circle cx="195" cy="720" r="560" stroke="rgba(255, 255, 255, 0.14)" strokeWidth="1.5" />
      </Paths>
      <Stars at={stars} fill={color.textSoft} />
      <Column $side={24} $bottom={18}>
        <TopBar>
          <Heading>Ranks</Heading>
          <FriendLink href="/app/referrals">Bring a friend</FriendLink>
        </TopBar>
        <Scene width={390} height={290} min={0.62}>
          <Stage {...badges.handlers}>
            {ranks.map((r, i) => {
              const away = i - badges.at;
              const far = Math.abs(away);
              return (
                <Badge
                  key={r.name}
                  style={{
                    transform: `translate(${(195 + away * spacing).toFixed(1)}px, ${(144 + away * away * 26).toFixed(1)}px) scale(${Math.max(0.3, 1 - far * 0.55).toFixed(3)})`,
                    opacity: far > 2 ? 0 : 1,
                  }}
                >
                  <Art name={r.art} alt="" width={236} loading="eager" style={{ filter: i <= here ? 'none' : i === badges.index ? 'brightness(.92)' : 'brightness(.62) saturate(.6)' }} />
                </Badge>
              );
            })}
          </Stage>
        </Scene>
        <Words aria-live="polite">
          <h2>{level.name}</h2>
          <strong>{payRange(level)} an ad</strong>
          <p>{level.what}</p>
          <p>{standing(level, { rank, reached, total, skills, scores }, now)}</p>
        </Words>
        <Picks role="group" aria-label="Choose a rank">
          {ranks.map((r, i) => (
            <button key={r.name} type="button" aria-label={i > here ? `${r.name}, not open yet` : r.name} aria-pressed={i === badges.index} data-closed={i > here || undefined} onClick={() => badges.goTo(i)}>
              <Art name={r.art} alt="" width={44} loading="eager" />
            </button>
          ))}
        </Picks>
        <Note>What ads offer at this rank, not a promise of income.</Note>
        <div style={{ margin: `auto -2px ${fit(2, 20)}` }}>{ready ? <ButtonLink href={reachedPath(ready)}>Collect {ready}</ButtonLink> : <ButtonLink href="/app/rankings/score">See my score</ButtonLink>}</div>
        <AppNav />
      </Column>
    </Screen>
  );
}
