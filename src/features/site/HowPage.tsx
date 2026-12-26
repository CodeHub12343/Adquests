'use client';

import { useState } from 'react';
import styled from 'styled-components';
import { type ArtName } from '@/components/Art';
import { Choices, Floating, Heading, Headline, Lead, Panel, Section } from './parts';
import { SitePage } from './SitePage';
import { narrow, type, wide } from './size';
import { useTerms } from '@/features/pricing/TermsProvider';
import { Robot } from '@/features/robot/Robot';
import { shortMoney } from '@/lib/money';
import { color } from '@/theme';

const Trip = styled.ol`
  position: relative;

  > svg { position: absolute; inset: 0; width: 100%; height: 100%; }
  ${narrow} { > svg { display: none; } }
`;

const Step = styled.li`
  position: relative;
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: ${wide(20, 8, 130)};
  align-items: center;
  min-height: 440px;

  > img { justify-self: center; }
  &:nth-of-type(even) > img { order: 2; }

  ${narrow} {
    grid-template-columns: minmax(0, 1fr);
    gap: 10px;
    min-height: 0;
    padding: 34px 0;
    text-align: center;

    &:nth-of-type(even) > img { order: 0; }
    > img { max-height: 230px; object-fit: contain; }
    p { margin-inline: auto; }
  }
`;

const Answer = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: ${wide(20, 3, 48)};
  margin-top: ${wide(30, 4, 56)};

  p {
    flex: 1 1 280px;
    min-height: 4.2em;
    font-size: ${type(26, 3.2, 46)};
    font-weight: 300;
    line-height: 1.18;
    letter-spacing: -0.02em;
    text-wrap: balance;
  }
`;

type Stop = { art: ArtName; width: number; share: number; seconds: number; first: string; bold: string; text: string };

const tripWith = (first: string): readonly Stop[] => [
  { art: 'smile', width: 300, share: 70, seconds: 6, first: 'Say what', bold: 'you like', text: 'Cars, food, games, whatever. That’s how we pick ads for you, and you can change it or wipe it any time.' },
  { art: 'can', width: 200, share: 44, seconds: 5, first: 'Pick', bold: 'an ad', text: 'They run from 5 seconds to a minute. You see what each step pays before you start, and it can’t go down once you have.' },
  { art: 'lens', width: 310, share: 66, seconds: 7, first: 'Watch and', bold: 'answer', text: 'A few questions about what you just saw. Then rate it. Love it or hate it, the pay’s the same.' },
  { art: 'gem', width: 300, share: 62, seconds: 5, first: 'Say', bold: '“Pay me now”', text: 'Finish, or stop halfway. What you’ve earned goes into your PayMeNow wallet.' },
  { art: 'bank', width: 340, share: 72, seconds: 6, first: 'Take it', bold: 'out', text: `The first time, you need ${first} and a quick ID check. After that, take out smaller amounts when you like.` },
];

const worries = [
  { ask: 'stop halfway?', say: 'You keep what you’ve earned. Do three steps out of four on a $10 ad and $6 is yours.', smiling: true },
  { ask: 'get one wrong?', say: 'Have another go. You never lose money you’ve already earned.', smiling: true },
  { ask: 'hate the ad?', say: 'Say so! Honest is the whole point. Tap “I don’t like this” and I’ll find something else.', smiling: false },
  { ask: 'can’t hear it?', say: 'Every ad has captions. You can make the text bigger, or have the questions read out.', smiling: true },
  { ask: 'run out of ads?', say: 'It happens. I’ll tell you when something you’d like turns up.', smiling: false },
  { ask: 'think you paid me wrong?', say: 'Tap “This looks wrong” on the receipt. A person will check it, not a computer.', smiling: true },
] as const;

const route = 'M240 180 C 240 420, 760 380, 760 640 S 240 860, 240 1120 S 760 1340, 760 1600 S 240 1840, 240 2160';

function WhatIf() {
  const [chosen, setChosen] = useState(0);
  const worry = worries[chosen]!;
  return (
    <Panel $fill={color.raised} style={{ padding: `${wide(34, 5, 80)} ${wide(22, 5, 80)}` }}>
      <Heading>
        What if <b>I…</b>
      </Heading>
      <Choices $chosen="dark" style={{ marginTop: 30 }}>
        {worries.map(({ ask }, i) => (
          <button key={ask} type="button" aria-pressed={i === chosen} onClick={() => setChosen(i)}>
            {ask}
          </button>
        ))}
      </Choices>
      <Answer>
        <Robot mood={worry.smiling ? 'happy' : 'idle'} says={worry.say} width={250} style={{ width: wide(150, 18, 250) }} />
        <p aria-live="polite">{worry.say}</p>
      </Answer>
    </Panel>
  );
}

export function HowPage() {
  const trip = tripWith(shortMoney(useTerms().first));
  return (
    <SitePage
      invite={{ first: 'Five steps.', second: 'The first is free', label: 'Create my account', href: '/join' }}
    >
      <Section $top={wide(40, 6, 90)} style={{ textAlign: 'center' }}>
        <Headline>
          From an ad
          <br />
          <b>to your bank</b>
        </Headline>
        <Lead style={{ margin: '28px auto 0', maxWidth: 560 }}>Here’s the whole trip, start to finish. No small print hiding at the end.</Lead>
      </Section>

      <Section $top={wide(30, 6, 90)}>
        <Trip>
          <svg viewBox="0 0 1000 2400" preserveAspectRatio="none" fill="none" aria-hidden="true">
            <path d={route} stroke={color.raised} strokeWidth="2" vectorEffect="non-scaling-stroke" />
            <path d={route} stroke={color.money} strokeWidth="5" strokeLinecap="round" strokeDasharray="1 26" vectorEffect="non-scaling-stroke" />
          </svg>
          {trip.map(({ art, width, share, seconds, first, bold, text }) => (
            <Step key={art}>
              <Floating name={art} width={width} size={`min(${width}px, ${share}%)`} seconds={seconds} />
              <div>
                <Heading>
                  {first} <b>{bold}</b>
                </Heading>
                <Lead style={{ marginTop: 18, maxWidth: 440 }}>{text}</Lead>
              </div>
            </Step>
          ))}
        </Trip>
      </Section>

      <Section $top={wide(100, 11, 170)}>
        <WhatIf />
      </Section>
    </SitePage>
  );
}
