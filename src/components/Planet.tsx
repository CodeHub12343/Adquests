'use client';

import type { ReactNode } from 'react';
import styled from 'styled-components';
import { color, motion } from '@/theme';
import { Art, type ArtName } from './Art';

const Body = styled.div<{ $size: number }>`
  position: relative;
  width: ${({ $size }) => $size}px;
  height: ${({ $size }) => $size}px;
`;

const Surface = styled(Art)`
  position: absolute;
  animation: ${motion.spin} 160s linear infinite;
`;

const Track = styled.svg`
  position: absolute;
  left: 50%;
  top: 50%;
  transform: translate(-50%, -50%) rotate(-90deg);
  pointer-events: none;

  circle { fill: none; stroke: ${color.track}; stroke-width: 5; }
  circle + circle { stroke: ${color.money}; stroke-linecap: round; }
`;

const Label = styled.div`
  position: absolute;
  inset: 0;
  text-align: center;
  pointer-events: none;
`;

type Props = {
  size: number;
  /** Space between the planet and the progress ring around it. */
  ringRadius: number;
  /** How far round the ring has filled, from 0 to 1. */
  progress: number;
  /** The colour they picked in their profile. */
  look: { art: ArtName };
  children: ReactNode;
};

/** The planet that holds someone's balance, with the ring that fills towards the first withdrawal. */
export function BalancePlanet({ size, ringRadius, progress, look, children }: Props) {
  const box = ringRadius * 2 + 38;
  const art = Math.round(size * 1.0565);
  const share = Math.min(1, Math.max(0, progress)) * 100;
  return (
    <Body $size={size}>
      <Surface name={look.art} alt="" width={art} style={{ left: (size - art) / 2, top: (size - art) / 2 }} preload />
      <Track width={box} height={box} viewBox={`0 0 ${box} ${box}`} aria-hidden="true">
        <circle cx={box / 2} cy={box / 2} r={ringRadius} />
        {share > 0 && <circle cx={box / 2} cy={box / 2} r={ringRadius} pathLength={100} strokeDasharray={`${share.toFixed(1)} 100`} />}
      </Track>
      <Label>{children}</Label>
    </Body>
  );
}
