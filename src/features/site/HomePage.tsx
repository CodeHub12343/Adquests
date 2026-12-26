'use client';

import styled from 'styled-components';
import { Art } from '@/components/Art';
import { useTerms } from '@/features/pricing/TermsProvider';
import { shortMoney } from '@/lib/money';
import { color, rem } from '@/theme';
import { Stands, Tilt } from './depth';
import { Facts } from './Facts';
import { AskMe } from './home/AskMe';
import { FairQuestions } from './home/FairQuestions';
import { FirstWithdrawal } from './home/FirstWithdrawal';
import { HowItWorks } from './home/HowItWorks';
import { LikesDeck } from './home/LikesDeck';
import { RankClimb } from './home/RankClimb';
import { JoinDock, ownJoinButton } from './JoinDock';
import { Actions, BigLink, Heading, Headline, Lead, Panel, Section, Small, Two } from './parts';
import { PracticeAd } from './PracticeAd';
import { SitePage } from './SitePage';
import { narrow, type, wide } from './size';
import { StopEarly } from './StopEarly';
import { WatchingRobot } from './WatchingRobot';

/** Wide pages: words on the left, the robot on the right. Phones: words, robot, then the buttons within reach. */
const Hero = styled.div`
  display: grid;
  grid-template: 'words robot' auto 'buttons robot' 1fr / minmax(0, 9fr) minmax(0, 11fr);
  column-gap: 10px;

  > :nth-child(1) { grid-area: words; padding-top: ${wide(0, 7, 110)}; }
  > :nth-child(2) { grid-area: robot; }
  > :nth-child(3) { grid-area: buttons; margin-top: 38px; }
  > :nth-child(1) p { max-width: 520px; margin-top: 28px; }
  > :nth-child(3) p { margin-top: 24px; }

  ${narrow} {
    grid-template: 'words' auto 'robot' auto 'buttons' auto / minmax(0, 1fr);

    > :nth-child(1) { padding-top: 4px; }
    > :nth-child(1) p { margin-top: 12px; }
    /* Edge to edge, tucked up under the words. */
    > :nth-child(2) { margin: -14px ${wide(-22, -5, -64)} 0; }
    > :nth-child(3) { margin-top: 12px; text-align: center; }
    > :nth-child(3) p { margin-top: 0; }
    h1 { font-size: ${type(38, 12.6, 104)}; }
  }

  /* A phone held sideways: side by side again, small enough to see at once. */
  @media (orientation: landscape) and (max-height: 520px) and (min-width: 560px) {
    grid-template: 'words robot' auto 'buttons robot' 1fr / minmax(0, 1fr) minmax(0, 340px);
    column-gap: 24px;

    > :nth-child(1) { padding-top: 0; }
    > :nth-child(1) p { margin-top: 10px; font-size: ${rem(17)}; }
    > :nth-child(2) { margin: -64px 0 0; }
    > :nth-child(3) { margin-top: 16px; text-align: left; }
    h1 { font-size: ${type(34, 5.6, 56)}; }
  }
`;

const HeroActions = styled(Actions)`
  ${narrow} {
    gap: 4px;
    > a { width: 100%; }
    > a + a { min-height: 48px; background: none; box-shadow: none; }
  }
`;

const Practice = styled(Section)`
  ${narrow} { padding-left: 10px; padding-right: 10px; h2 { padding: 0 12px; } }
`;

const Business = styled(Two)`
  position: relative;
  padding: ${wide(34, 5, 76)} ${wide(26, 5, 76)};

  > div { transform: translateZ(30px); }
  a { display: inline-flex; }
  img { margin: 0 auto; transform: translateZ(90px); }

  transform-style: preserve-3d;

  /* The megaphone breaks out of the top of its block. */
  ${narrow} {
    gap: 4px;
    padding-top: 0;
    img { max-width: 78%; order: -1; margin-top: -70px; }
  }
`;

export function HomePage() {
  const { first } = useTerms();
  return (
    <>
      <SitePage invite={{ first: 'Your next ad', second: 'could pay you', label: 'Create my account', href: '/join' }}>
        <Section>
          <Hero>
            <div>
              <Headline>
                Your attention
                <br />
                <b>is worth money</b>
              </Headline>
              <Lead>Watch ads and say what you really think. Every step you finish pays, even if you stop early.</Lead>
            </div>
            <WatchingRobot />
            <div>
              <HeroActions {...ownJoinButton}>
                <BigLink href="/join">Create my account</BigLink>
                <BigLink href="#try" $tone="glass">
                  Try a practice ad
                </BigLink>
              </HeroActions>
              <Small>Your first withdrawal opens at {shortMoney(first)}.</Small>
            </div>
          </Hero>
        </Section>

        <HowItWorks />

        <Practice id="try" $top={wide(84, 12, 180)}>
          <Heading style={{ marginBottom: wide(24, 4, 44) }}>
            Go on, <b>try one</b>
          </Heading>
          <Stands>
            <Tilt most={4}>
              <PracticeAd />
            </Tilt>
          </Stands>
        </Practice>

        <Section $top={wide(76, 12, 180)}>
          <StopEarly />
        </Section>

        <LikesDeck />
        <AskMe />
        <RankClimb />
        <FirstWithdrawal />

        <Section $top={wide(76, 12, 180)}>
          <Heading style={{ marginBottom: wide(26, 4, 60) }}>
            Before you <b>join</b>
          </Heading>
          <Facts />
        </Section>

        <FairQuestions />

        <Section $top={wide(150, 12, 180)}>
          <Stands>
            <Tilt most={5}>
              <Panel $fill={color.brick} style={{ transformStyle: 'preserve-3d' }}>
                <Business>
                  <div>
                    <Heading>
                      Got something <b>to show people?</b>
                    </Heading>
                    <Lead style={{ margin: '22px 0 32px', maxWidth: 460, color: color.white }}>Set your own reward, ask your own questions and pay for people who really watched.</Lead>
                    <BigLink href="/advertisers" $tone="white">
                      See how it works
                    </BigLink>
                  </div>
                  <Art name="mega" alt="" width={480} style={{ width: 'min(480px, 100%)', height: 'auto' }} />
                </Business>
              </Panel>
            </Tilt>
          </Stands>
        </Section>
      </SitePage>
      <JoinDock />
    </>
  );
}
