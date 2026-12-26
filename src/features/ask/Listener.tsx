'use client';

import styled from 'styled-components';
import { Scene } from '@/components/Scene';
import { Robot } from '@/features/robot/Robot';
import { color, motion } from '@/theme';

const Bars = styled.div`
  position: absolute;
  left: 195px;
  top: 144px;

  > span { position: absolute; left: -2px; top: -132px; width: 4px; height: 34px; transform-origin: 2px 132px; }
  > span > span {
    display: block;
    height: 34px;
    border-radius: 2px;
    transform-origin: 50% 100%;
    transform: scaleY(0.36);
    animation-timing-function: ease-in-out;
    animation-iteration-count: infinite;
  }
  &[data-mood='idle'] > span > span { background: ${color.edge}; animation-name: ${motion.hush}; }
  &[data-mood='answer'] > span > span { background: ${color.sky}; animation-name: ${motion.hush}; }
  &[data-mood='listening'] > span > span { background: ${color.money}; animation-name: ${motion.listening}; }
`;

const Standing = styled(Robot)`
  position: absolute;
  left: 97px;
  top: 46px;
`;

const count = 60;
/** Each bar gets its own pace and starting point, so the ring never moves in step. */
const pace = (i: number) => (i * 7) % 5;
const start = (i: number) => ((i * 37) % 60) / 30;

type Props = { mood: 'idle' | 'listening' | 'answer'; says: string };

/** The robot, with a ring of sound around it that wakes up while it listens. */
export function Listener({ mood, says }: Props) {
  return (
    <Scene width={390} height={288} min={0.52}>
      <Bars data-mood={mood} aria-hidden="true">
        {Array.from({ length: count }, (_, i) => (
          <span key={i} style={{ transform: `rotate(${i * (360 / count)}deg)` }}>
            <span style={{ animationDuration: `${(mood === 'listening' ? 0.5 + pace(i) * 0.11 : 2 + pace(i) * 0.3).toFixed(2)}s`, animationDelay: `-${start(i).toFixed(2)}s` }} />
          </span>
        ))}
      </Bars>
      <Standing mood={mood === 'listening' ? 'listening' : mood === 'answer' ? 'happy' : 'idle'} says={says} width={196} preload />
    </Scene>
  );
}
