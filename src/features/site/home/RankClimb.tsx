'use client';

import Link from 'next/link';
import { useState } from 'react';
import styled from 'styled-components';
import { Art } from '@/components/Art';
import { ranks } from '@/data/ranks';
import { payRange } from '@/features/ranks/words';
import { Robot } from '@/features/robot/Robot';
import { color, rem } from '@/theme';
import { Tilt } from '../depth';
import { Heading, inlineLink, Lead, Panel, Section } from '../parts';
import { narrow, type, wide } from '../size';

const Room = styled(Panel)`
  display: grid;
  grid-template: 'words scene' auto 'pay scene' 1fr 'climb climb' auto / minmax(0, 1fr) minmax(0, 1fr);
  column-gap: ${wide(20, 4, 60)};
  padding: ${wide(34, 5, 76)} ${wide(20, 5, 76)};
  transition: background-color 0.5s;

  > :nth-child(1) { grid-area: words; }
  > :nth-child(2) { grid-area: scene; }
  > :nth-child(3) { grid-area: climb; }
  > :nth-child(4) { grid-area: pay; align-self: end; }

  ${narrow} { grid-template: 'words' auto 'scene' auto 'climb' auto 'pay' auto / minmax(0, 1fr); }
`;

const Scene = styled.div`
  container-type: inline-size;
  position: relative;
  width: 100%;
  max-width: 560px;
  margin: 0 auto;

  > :first-child { height: 86cqw; }
`;

/** Turns once in space on the way to each new rank. */
const Badge = styled.div`
  position: absolute;
  right: 0;
  top: 0;
  width: 70cqw;
  transform-style: preserve-3d;
  transition: transform 0.9s cubic-bezier(0.25, 1, 0.35, 1);
`;

const Fan = styled.div`
  position: absolute;
  z-index: 2;
  left: -2cqw;
  bottom: -2cqw;
  transform-origin: 40% 92%;
  transition: transform 0.5s cubic-bezier(0.3, 1.4, 0.5, 1);
`;

const Climb = styled.div`
  display: flex;
  gap: ${wide(4, 0.8, 10)};
  align-items: flex-end;
  margin-top: ${wide(22, 3, 44)};

  button { position: relative; flex: 1; min-width: 0; min-height: 56px; border-radius: ${wide(12, 1.4, 20)}; background: rgba(0, 0, 0, 0.32); font-size: ${type(16, 1.4, 20)}; font-weight: 700; transition: background-color 0.3s; }
  button[data-done] { background: ${color.white}; color: ${color.ink}; }
  button span { position: absolute; inset: auto 0 14px; }

  :root[data-contrast] & button { box-shadow: inset 0 0 0 1.5px #fff; }
  /* Names don't fit side by side on a phone. The rank's name is written large below. */
  ${narrow} { button span { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); } }
`;

const Pay = styled.div`
  margin-top: 22px;

  h3 { font-size: ${type(56, 7.4, 112)}; font-weight: 800; font-style: italic; line-height: 0.95; letter-spacing: -0.055em; }
  > p { margin-top: 12px; }
  > p:first-of-type { font-size: ${type(24, 2.4, 34)}; font-weight: 700; line-height: 1.15; }
  a { ${inlineLink} margin-top: 6px; font-size: ${rem(18)}; }
`;

/** Six ranks. The robot looks up at the badge, and grows a little with each one. */
export function RankClimb() {
  const [place, setPlace] = useState(3);
  const rank = ranks[place]!;
  return (
    <Section $top={wide(76, 12, 180)}>
      <Room $fill={rank.tint} style={{ backgroundColor: rank.tint }}>
        <div>
          <Heading>
            Good answers <b>move you up</b>
          </Heading>
          <Lead style={{ marginTop: 18, maxWidth: 440 }}>Everyone starts as an Explorer. Honest, careful answers open better ads.</Lead>
        </div>
        <Scene>
          <Tilt most={9}>
            <Badge style={{ transform: `rotateY(${(place - 3) * 360}deg)` }}>
              <Art name={rank.art} alt="" width={400} loading="eager" style={{ width: '100%', height: 'auto' }} />
            </Badge>
          </Tilt>
          <Fan style={{ transform: `scale(${0.8 + place * 0.08})` }}>
            <Robot mood={place > 3 ? 'thumbsUp' : 'happy'} says={rank.name} trick={{ name: place === ranks.length - 1 ? 'dance' : 'jump', turn: place }} facing={0.35} width={300} style={{ width: '52cqw', maxWidth: 'none' }} label="The robot, looking at the badge. Press it to play" />
          </Fan>
        </Scene>
        <Climb role="group" aria-label="Ranks">
          {ranks.map((r, i) => (
            <button key={r.name} type="button" aria-pressed={i === place} data-done={i <= place || undefined} onClick={() => setPlace(i)} style={{ height: 56 + i * 11 }}>
              <span>{r.name}</span>
            </button>
          ))}
        </Climb>
        <Pay>
          <h3 aria-live="polite">{rank.name}</h3>
          <p>{payRange(rank)} for each ad</p>
          <Lead>{rank.what} That’s what an ad can pay, not a promise.</Lead>
          <Link href="/rankings">How ranks work</Link>
        </Pay>
      </Room>
    </Section>
  );
}
