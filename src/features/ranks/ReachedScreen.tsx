'use client';

import Link from 'next/link';
import { useEffect, useState, type CSSProperties } from 'react';
import styled, { keyframes } from 'styled-components';
import { Art } from '@/components/Art';
import { ButtonLink } from '@/components/Button';
import { Icon } from '@/components/Icon';
import { Redirect } from '@/components/Redirect';
import { Scene } from '@/components/Scene';
import { Column, Screen, TopBar } from '@/components/Screen';
import { rankPlace, ranks } from '@/data/ranks';
import { reachRank, useMember } from '@/features/account/useMember';
import { fit, motion, rem } from '@/theme';
import { useScore } from './useScore';
import { payRange } from './words';

const land = keyframes`
  0% { transform: scale(0.55) rotateY(-540deg); }
  70% { transform: scale(1.08) rotateY(14deg); }
  100% { transform: none; }
`;
const wave = keyframes`from { transform: scale(0.45); opacity: 0.9; } to { transform: scale(1.6); opacity: 0; }`;

const Close = styled(Link)`
  display: flex;
  align-items: center;
  justify-content: center;
  width: 44px;
  height: 44px;
  margin: 0 -8px 0 auto;
  border-radius: 50%;
`;

const Stage = styled.div`
  position: absolute;
  left: 45px;
  top: 24px;
  width: 300px;
  height: 300px;
  perspective: 900px;

  > i {
    position: absolute;
    inset: 0;
    border: 2px solid var(--pale);
    border-radius: 50%;
    animation: ${wave} 3s ease-out infinite;
  }
  > i + i { animation-delay: 1.5s; }
`;

const Old = styled.div`
  position: absolute;
  inset: -14px;
  animation: ${motion.spin} 24s linear infinite;

  img { position: absolute; }
`;

const Badge = styled.button`
  position: relative;
  display: block;
  width: 300px;
  height: 300px;
  border-radius: 50%;
`;

const Spun = styled(Art)`
  animation: ${land} 1.1s cubic-bezier(0.2, 0.8, 0.3, 1), ${motion.float} 5s ease-in-out 1.1s infinite;
`;

const Heading = styled.h1<{ $long: boolean }>`
  font-size: ${rem(28)};
  font-weight: 300;
  line-height: 1;
  text-align: center;

  span {
    display: block;
    margin-top: 4px;
    color: var(--pale);
    font-size: ${({ $long }) => ($long ? `clamp(${rem(50)}, 17.5vw, ${rem(68)})` : rem(92))};
    font-weight: 800;
    font-style: italic;
    letter-spacing: -0.04em;
  }
`;

const Text = styled.p`
  margin: ${fit(12, 26)} 12px ${fit(16, 30)};
  font-size: ${rem(19)};
  line-height: 1.4;
  text-align: center;
  text-wrap: balance;

  b { white-space: nowrap; }
`;

/** The moment a new rank opens. Opening the page is what collects it, and it can be opened again later. */
export function ReachedScreen({ slug }: { slug: string }) {
  const member = useMember();
  const { ready } = useScore();
  /** Changing it lands the badge again. */
  const [spins, setSpins] = useState(0);

  const place = ranks.findIndex((r) => r.name.toLowerCase() === slug);
  const level = ranks[place];
  const isNew = level !== undefined && level.name === ready;
  const mine = place > 0 && place <= rankPlace(member.rank);

  useEffect(() => {
    if (isNew) void reachRank(level.name);
  }, [isNew, level]);

  if (!level || (!isNew && !mine)) return <Redirect to="/app/rankings" />;

  const earlier = ranks.slice(0, place);
  return (
    <Screen style={{ '--pale': level.pale } as CSSProperties}>
      <Column $top={46}>
        <TopBar>
          <Close href="/app/rankings" aria-label="Close">
            <Icon name="close" size={20} />
          </Close>
        </TopBar>
        <div style={{ height: fit(0, 16), flex: 'none' }} />
        <Scene width={390} height={372} min={0.7}>
          <Stage>
            <i />
            <i />
            <Old>
              {earlier.map((r, i) => {
                const angle = ((-150 + (i * 360) / earlier.length) * Math.PI) / 180;
                return <Art key={r.name} name={r.art} alt="" width={62} loading="eager" style={{ left: 164 + 164 * Math.cos(angle) - 31, top: 164 + 164 * Math.sin(angle) - 31 }} />;
              })}
            </Old>
            <Badge type="button" aria-label="Spin the badge" onClick={() => setSpins(spins + 1)}>
              <Spun key={spins} name={level.art} alt="" width={300} preload />
            </Badge>
          </Stage>
        </Scene>
        <Heading $long={level.name.length > 5}>
          You made it to <span>{level.name}</span>
        </Heading>
        <Text>
          {place >= 3 ? 'Research panels' : 'Ads'} paying <b>{payRange(level)}</b> can find you now, when a brand needs someone like you.
        </Text>
        <ButtonLink href="/app/dashboard" style={{ marginTop: 'auto' }}>
          Back to my ads
        </ButtonLink>
      </Column>
    </Screen>
  );
}
