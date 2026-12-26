'use client';

import styled from 'styled-components';
import { Art } from '@/components/Art';
import { Scene } from '@/components/Scene';
import { color, motion } from '@/theme';

/** The planet is a circle this big, with its centre this far below the top of the picture. */
const radius = 420;
const centre = { x: 195, y: 492 };
const from = 32;
const to = 358;

const onSurface = (x: number) => centre.y - Math.sqrt(radius ** 2 - (x - centre.x) ** 2);
const along = (share: number) => from + (to - from) * share;

/** The curve over the planet, from the start to `share` of the way. */
const path = (share: number) =>
  `M${Array.from({ length: 41 }, (_, i) => along((share * i) / 40))
    .map((x) => `${x.toFixed(1)} ${onSurface(x).toFixed(1)}`)
    .join(' L')}`;

const flagFoot = { x: to, y: onSurface(to) };

const Surface = styled(Art)`
  position: absolute;
  left: -248px;
  top: 49px;
  max-width: none;
  animation: ${motion.spin} 300s linear infinite;
`;

const Path = styled.svg`
  position: absolute;
  left: 0;
  top: 0;
  overflow: visible;
  fill: none;
  stroke-linecap: round;

  .way { stroke: ${color.edge}; stroke-width: 3; stroke-dasharray: 1 9; }
  .done { stroke: ${color.money}; stroke-width: 5; }
  .pole { stroke: ${color.white}; stroke-width: 2.5; }
  text { fill: ${color.ink}; font-size: 14px; font-weight: 800; text-anchor: middle; }
`;

const Traveller = styled(Art)`
  position: absolute;
  animation: ${motion.bob} 4s ease-in-out infinite;
`;

type Props = { progress: number; open: boolean; label: string; /** What's written on the flag, like $100. */ flag: string };

/** The balance crossing a planet on its way to the flag. */
export function Horizon({ progress, open, label, flag }: Props) {
  // Stops short of the flag so it never hides the words.
  const x = Math.min(along(progress), to - 78);
  return (
    <Scene width={390} height={110} min={0.8}>
      <Surface name="planetBig" alt="" width={886} preload />
      <Path width="390" height="120" viewBox="0 0 390 120" role="img" aria-label={label}>
        <path className="way" d={path(1)} />
        {progress > 0 && <path className="done" d={path(progress)} />}
        <g transform={`translate(${flagFoot.x} ${flagFoot.y.toFixed(1)})`}>
          <path className="pole" d="M0 0 V-34" />
          <path d="M0 -34 H-52 L-45 -23 L-52 -12 H0 Z" fill={open ? color.money : color.white} />
          <text x="-23" y="-18">{flag}</text>
        </g>
      </Path>
      <Traveller name="gem" alt="" loading="eager" width={46} style={{ left: x - 23, top: onSurface(x) - 52 }} />
    </Scene>
  );
}
