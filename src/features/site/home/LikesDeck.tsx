'use client';

import { useRef, useState, type PointerEvent } from 'react';
import styled from 'styled-components';
import { Art } from '@/components/Art';
import { Robot } from '@/features/robot/Robot';
import type { Mood, Trick } from '@/features/robot/types';
import { color, rem } from '@/theme';
import { Heading, Lead, Section, Two } from '../parts';
import { narrow, type, wide } from '../size';
import { likes, verdict } from './likes';

const Scene = styled.div`
  position: relative;
  width: 100%;
  max-width: 460px;
  height: ${wide(500, 44, 590)};
  margin: 0 auto;
  perspective: 1100px;

  /* The space above the robot's head tucks up under the words. */
  ${narrow} { height: 470px; margin-top: -54px; }
`;

const Behind = styled.div`
  position: absolute;
  left: 50%;
  top: 0;
  width: 330px;
  max-width: 100%;
  transform: translateX(-50%);
`;

const Deck = styled.div`
  position: absolute;
  z-index: 1;
  inset: auto 0 0;
  height: 316px;
  transform-style: preserve-3d;
  pointer-events: none;
`;

const Card = styled.div<{ $fill: string; $place: number; $kept?: boolean }>`
  --dx: 0px;
  position: absolute;
  left: 50%;
  bottom: 66px;
  display: grid;
  grid-template-rows: minmax(0, 1fr) auto;
  justify-items: center;
  width: 250px;
  height: 236px;
  margin-left: -125px;
  padding: 16px 20px 14px;
  border: 3px solid ${color.ink};
  border-radius: 28px;
  background: ${({ $fill }) => $fill};
  color: ${color.ink};
  transform-origin: 50% 130%;
  transition: transform 0.45s cubic-bezier(0.2, 0.9, 0.3, 1.1), visibility 0.45s;
  user-select: none;
  -webkit-user-select: none;
  touch-action: pan-y;

  transform: ${({ $place, $kept }) =>
    $place < 0
      ? `translateX(${$kept ? 130 : -130}%) rotateZ(${$kept ? 34 : -34}deg) rotateY(${$kept ? -50 : 50}deg)`
      : $place === 0
        ? 'translateX(var(--dx)) rotateZ(calc(var(--dx) / 1px * 0.09deg)) rotateY(calc(var(--dx) / 1px * 0.14deg))'
        : `translateY(${Math.min($place, 3) * 11}px) translateZ(${Math.min($place, 3) * -46}px)`};
  visibility: ${({ $place }) => ($place < 0 || $place > 3 ? 'hidden' : 'visible')};
  z-index: ${({ $place }) => 20 - $place};
  ${({ $place }) => $place === 0 && 'pointer-events: auto; cursor: grab;'}
  &[data-held] { transition: none; cursor: grabbing; }

  img { max-width: 100%; max-height: 100%; pointer-events: none; }
  b { font-size: ${rem(32)}; font-weight: 800; font-style: italic; line-height: 1.1; letter-spacing: -0.04em; }
`;

const Sure = styled.div`
  position: absolute;
  z-index: 30;
  inset: auto 0 0;
  display: flex;
  justify-content: center;
  gap: 10px;
  pointer-events: auto;

  button { min-height: 54px; padding: 0 22px; border-radius: 27px; background: ${color.white}; color: ${color.ink}; font-size: ${rem(18)}; font-weight: 700; white-space: nowrap; }
  button:first-child:not(:only-child) { background: ${color.raised}; color: ${color.white}; }
  :root[data-contrast] & button { box-shadow: inset 0 0 0 1.5px #fff; }
`;

const Result = styled.p`
  position: absolute;
  z-index: 25;
  inset: auto 0 80px;
  padding: 24px;
  border-radius: 28px;
  background: ${color.shell};
  color: ${color.ink};
  font-size: ${type(22, 2, 27)};
  font-weight: 600;
  line-height: 1.25;
  text-align: center;
  text-wrap: balance;
`;

type Way = 'yes' | 'no' | null;
/** How far a card goes, in pixels, before letting go means it. */
const far = 80;

/** Slide cards one way or the other. The robot watches your hand and takes the hint. */
export function LikesDeck() {
  const [said, setSaid] = useState<readonly boolean[]>([]);
  const [way, setWay] = useState<Way>(null);
  const [trick, setTrick] = useState<{ name: Trick; turn: number }>({ name: 'thumbs', turn: 0 });
  const start = useRef<number | null>(null);
  const at = said.length;
  const done = at === likes.length;
  const kept = likes.filter((_, i) => said[i]).map((l) => l.name);
  const last = said[at - 1];

  const decide = (yes: boolean) => {
    if (done) return;
    setSaid([...said, yes]);
    setWay(null);
    if (yes || at === likes.length - 1) setTrick({ name: at === likes.length - 1 ? 'dance' : 'thumbs', turn: trick.turn + 1 });
  };
  const slide = (e: PointerEvent<HTMLDivElement>) => {
    if (start.current === null) return;
    const by = e.clientX - start.current;
    e.currentTarget.style.setProperty('--dx', `${by}px`);
    setWay(by > 24 ? 'yes' : by < -24 ? 'no' : null);
  };
  const drop = (e: PointerEvent<HTMLDivElement>, count = true) => {
    if (start.current === null) return;
    const by = e.clientX - start.current;
    start.current = null;
    delete e.currentTarget.dataset.held;
    e.currentTarget.style.removeProperty('--dx');
    setWay(null);
    if (count && Math.abs(by) > far) decide(by > 0);
  };

  const mood: Mood = done ? 'happy' : way === 'yes' ? 'happy' : way === 'no' ? 'sad' : last === false ? 'thinking' : 'idle';
  const says = done ? verdict(kept) : at ? `${likes[at - 1]!.name}? ${last ? 'Noted' : 'Gone'}` : 'What do you like?';

  return (
    <Section $top={wide(76, 12, 180)}>
      <Two>
        <div>
          <Heading>
            Show me what <b>you’re into</b>
          </Heading>
          <Lead style={{ marginTop: 20, maxWidth: 440 }}>Slide a card right to keep it, left to lose it. That’s how I pick your ads, and you can change it any time.</Lead>
        </div>
        <Scene>
          <Behind>
            <Robot mood={mood} says={says} trick={trick} width={330} style={{ width: '100%' }} />
          </Behind>
          <Deck>
            {likes.map(({ name, art, fill }, i) => (
              <Card
                key={name}
                $fill={fill}
                $place={i - at}
                $kept={said[i]}
                aria-hidden={i !== at || undefined}
                onPointerDown={(e) => {
                  if (i !== at) return;
                  start.current = e.clientX;
                  e.currentTarget.dataset.held = '';
                  e.currentTarget.setPointerCapture(e.pointerId);
                }}
                onPointerMove={slide}
                onPointerUp={(e) => drop(e)}
                onPointerCancel={(e) => drop(e, false)}
              >
                <Art name={art} alt="" width={200} draggable={false} style={{ width: 'auto', height: 'auto' }} />
                <b>{name}</b>
              </Card>
            ))}
            {done && <Result>{verdict(kept)}</Result>}
            <Sure>
              {done ? (
                <button type="button" onClick={() => setSaid([])}>
                  Start again
                </button>
              ) : (
                <>
                  <button type="button" onClick={() => decide(false)} aria-label={`${likes[at]!.name}: not for me`}>
                    Not for me
                  </button>
                  <button type="button" onClick={() => decide(true)} aria-label={`${likes[at]!.name}: more of this`}>
                    More of this
                  </button>
                </>
              )}
            </Sure>
          </Deck>
        </Scene>
      </Two>
    </Section>
  );
}
