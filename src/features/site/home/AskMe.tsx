'use client';

import { useState } from 'react';
import styled from 'styled-components';
import { Robot } from '@/features/robot/Robot';
import type { Mood, Trick } from '@/features/robot/types';
import { color, motion } from '@/theme';
import { Heading, Lead, Section } from '../parts';
import { narrow, type, wide } from '../size';

type Line = { ask: string; say: string; mood: Mood; trick?: Trick };

const lines: readonly Line[] = [
  { ask: 'Next ad', say: 'Skipped! Here’s a 30-second one that pays $4.', mood: 'happy', trick: 'dance' },
  { ask: 'I don’t like this', say: 'Then you’ll see fewer like it. Saying no never costs you.', mood: 'sad' },
  { ask: 'Pay me now', say: 'You’ve done three steps, so $6 goes in your wallet. Stop here or carry on?', mood: 'thumbsUp', trick: 'thumbs' },
  { ask: 'Why this ad?', say: 'You told me you like cars, and this one’s open where you live.', mood: 'thinking' },
  { ask: 'How much more can I earn?', say: 'One step left on this ad. It pays $4.', mood: 'listening' },
  { ask: 'I’m done', say: 'Good work. Everything you earned is safe in your wallet.', mood: 'wave', trick: 'hello' },
];

const Grid = styled.div`
  display: grid;
  grid-template: 'words scene' auto 'asks scene' 1fr / minmax(0, 11fr) minmax(0, 10fr);
  column-gap: ${wide(20, 4, 60)};

  > :nth-child(1) { grid-area: words; }
  > :nth-child(2) { grid-area: scene; align-self: end; }
  > :nth-child(3) { grid-area: asks; }

  ${narrow} { grid-template: 'words' auto 'scene' auto 'asks' auto / minmax(0, 1fr); }
`;

const Asks = styled.div`
  margin-top: ${wide(14, 2.6, 36)};

  button {
    display: block;
    width: 100%;
    min-height: 56px;
    padding: 7px 0;
    border-top: 2px solid ${color.track};
    color: ${color.textMuted};
    font-size: ${type(25, 3, 42)};
    font-weight: 300;
    line-height: 1.12;
    letter-spacing: -0.03em;
    text-align: left;
    transition: color 0.2s, padding 0.3s cubic-bezier(0.2, 0.9, 0.3, 1);
  }
  @media (hover: hover) { button:hover { color: ${color.white}; padding-left: 10px; } }
  button[aria-pressed='true'] { padding-left: 14px; color: ${color.white}; font-weight: 800; font-style: italic; }
`;

const Scene = styled.div`
  display: grid;
  justify-items: center;

  /* Phones: it stays in sight while you go through the list. */
  ${narrow} { @media (min-height: 700px) { position: sticky; z-index: 1; top: 0; padding-top: 14px; background: ${color.ground}; } }
`;

const Bubble = styled.p`
  position: relative;
  display: grid;
  align-content: center;
  width: 100%;
  max-width: 470px;
  min-height: 5.1em;
  padding: 16px 24px;
  border-radius: 30px;
  background: ${color.shell};
  color: ${color.ink};
  font-size: ${type(21, 2, 28)};
  font-weight: 600;
  line-height: 1.25;
  letter-spacing: -0.01em;
  text-wrap: balance;
  transform-origin: 50% 120%;
  animation: ${motion.popIn} 0.4s cubic-bezier(0.3, 1.4, 0.5, 1);

  &::after { content: ''; position: absolute; left: calc(50% - 15px); bottom: -14px; border: solid transparent; border-width: 16px 15px 0; border-top-color: ${color.shell}; }
`;

/** Say something to the robot and it answers, the way it does in the app. */
export function AskMe() {
  const [at, setAt] = useState(2);
  const [turn, setTurn] = useState(0);
  const { say, mood, trick = 'pat' } = lines[at]!;
  return (
    <Section $top={wide(76, 12, 180)}>
      <Grid>
        <div>
          <Heading>
            Just <b>say it</b>
          </Heading>
          <Lead style={{ marginTop: 18, maxWidth: 460 }}>I’m your guide while you earn. Type it, tap it or say it out loud.</Lead>
        </div>
        <Scene>
          <Bubble key={turn} aria-live="polite">
            {say}
          </Bubble>
          <Robot mood={mood} says={`${turn}${say}`} trick={{ name: trick, turn }} width={500} style={{ width: 'min(500px, 88%)' }} />
        </Scene>
        <Asks role="group" aria-label="Things to say">
          {lines.map(({ ask }, i) => (
            <button
              key={ask}
              type="button"
              aria-pressed={i === at}
              onClick={() => {
                setAt(i);
                setTurn(turn + 1);
              }}
            >
              “{ask}”
            </button>
          ))}
        </Asks>
      </Grid>
    </Section>
  );
}
