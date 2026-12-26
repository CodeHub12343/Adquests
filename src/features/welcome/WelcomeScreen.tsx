'use client';

import type { PointerEvent } from 'react';
import styled from 'styled-components';
import { Art } from '@/components/Art';
import { ButtonLink } from '@/components/Button';
import { Logo } from '@/components/Logo';
import { Column, Screen } from '@/components/Screen';
import { Stars } from '@/components/Stars';
import { useTerms } from '@/features/pricing/TermsProvider';
import { Robot } from '@/features/robot/Robot';
import { brand } from '@/lib/brand';
import { shortMoney } from '@/lib/money';
import { prefersReducedMotion } from '@/lib/reducedMotion';
import { color, fit, motion, ratio, rem } from '@/theme';

/** Below this height the screen scrolls, so the title never runs into the robot. */
const tall = 'max(100dvh, 520px)';

/** The planet and robot, drawn on the 390 x 844 design frame. They shrink faster than the window so the text keeps its room. */
const Sky = styled.div`
  position: absolute;
  left: 50%;
  top: 0;
  z-index: -1;
  width: 390px;
  height: 844px;
  margin-left: -195px;
  transform-origin: 50% 0;
  transform: scale(min(1.25, ${ratio(`${tall} - 200px`, '644px')}));
`;

const OrbitLine = styled.svg`
  position: absolute;
  left: 0;
  top: 0;
  overflow: visible;
`;

const Layer = styled.div<{ $depth: number; $slow?: boolean }>`
  position: absolute;
  inset: 0;
  transform: translate(calc(var(--x, 0) * ${({ $depth }) => $depth}px), calc(var(--y, 0) * ${({ $depth }) => $depth * 0.6}px));
  transition: transform ${({ $slow }) => ($slow ? 0.4 : 0.25)}s ease-out;
`;

const Drifting = styled(Art)<{ $seconds: number; $delay?: number }>`
  position: absolute;
  animation: ${motion.floatTilt} ${({ $seconds }) => $seconds}s ${({ $delay = 0 }) => -$delay}s ease-in-out infinite;
`;

const Ground = styled(Art)`
  position: absolute;
  left: -185px;
  top: 382px;
  max-width: none;
  animation: ${motion.spin} 240s linear infinite;
`;

/** Stands on the top of the planet. */
const Standing = styled(Robot)`
  position: absolute;
  left: 40px;
  top: 114px;
`;

const Content = styled(Column)`
  min-height: ${tall};
  /* The robot stands behind this, so touches have to pass through the empty part. */
  pointer-events: none;

  > * { pointer-events: auto; }
`;

const Title = styled.h1`
  margin-top: auto;
  font-size: clamp(${rem(32)}, 10.5vw, ${rem(41)});
  font-weight: 300;
  line-height: 1.04;
  letter-spacing: -0.03em;
  text-align: center;

  b { display: block; font-weight: 800; font-style: italic; }
`;

const Intro = styled.p`
  margin: ${fit(8, 13)} 10px ${fit(16, 26)};
  color: ${color.textSoft};
  font-size: ${rem(17)};
  line-height: 1.4;
  text-align: center;
  text-wrap: balance;
`;

const SignIn = styled(ButtonLink)`
  margin-top: ${fit(2, 8)};
  color: ${color.white};
`;

const Rule = styled.p`
  margin: ${fit(6, 18)} 10px 0;
  color: ${color.textFaint};
  font-size: ${rem(14)};
  line-height: 1.35;
  text-align: center;
  text-wrap: balance;
`;

const stars = [[30, 132, 1.4], [352, 96, 1.6], [300, 150, 1], [84, 176, 1], [366, 262, 1.3], [22, 300, 1.1], [210, 104, 1.1]] as const;

export function WelcomeScreen() {
  const { first } = useTerms();
  const lean = (e: PointerEvent<HTMLElement>, x: number, y: number) => {
    e.currentTarget.style.setProperty('--x', x.toFixed(3));
    e.currentTarget.style.setProperty('--y', y.toFixed(3));
  };
  const follow = (e: PointerEvent<HTMLElement>) => {
    if (prefersReducedMotion()) return;
    const box = e.currentTarget.getBoundingClientRect();
    lean(e, (e.clientX - box.left) / box.width - 0.5, (e.clientY - box.top) / box.height - 0.5);
  };

  return (
    <Screen
      onPointerMove={follow}
      onPointerLeave={(e) => lean(e, 0, 0)}
    >
      <Stars at={stars} fill={color.textSoft} />
      <Sky>
        <OrbitLine width="390" height="460" viewBox="0 0 390 460" aria-hidden="true">
          <ellipse cx="195" cy="270" rx="214" ry="74" transform="rotate(-14 195 270)" fill="none" stroke={color.edge} strokeOpacity=".5" strokeWidth="1.5" />
        </OrbitLine>
        <Layer $depth={-30} $slow>
          <Drifting name="phones" alt="" loading="eager" width={96} $seconds={7} style={{ left: 14, top: 262 }} />
          <Drifting name="shoe" alt="" loading="eager" width={104} $seconds={6} $delay={2} style={{ left: 292, top: 128 }} />
          <Drifting name="gem" alt="" loading="eager" width={62} $seconds={5} $delay={1} style={{ left: 52, top: 148 }} />
        </Layer>
        <Ground name="planetBig" alt="" width={760} preload />
        <Layer $depth={16}>
          <Standing mood="wave" greets width={310} label={`The ${brand} robot. Press it to play`} preload />
        </Layer>
      </Sky>
      <Content $side={24} $top={52} $bottom={28}>
        <Logo size={22} />
        <Title>
          Your attention <b>is worth money</b>
        </Title>
        <Intro>Watch ads, answer questions and rate what you see. Every step you finish pays.</Intro>
        <ButtonLink href="/register">Create my account</ButtonLink>
        <SignIn href="/login" $tone="quiet" $height={48} $size={17}>
          Sign in
        </SignIn>
        <Rule>First withdrawal opens at {shortMoney(first)}. After that, take out smaller amounts.</Rule>
      </Content>
    </Screen>
  );
}
