'use client';

import styled from 'styled-components';
import { color } from '@/theme';

const Sky = styled.svg`
  position: absolute;
  left: 50%;
  top: 0;
  z-index: -1;
  transform: translateX(-50%);
  pointer-events: none;
`;

type Star = readonly [x: number, y: number, size: number];

/** A few still stars. Positions are on the 390 x 844 design frame. */
export function Stars({ at, fill = color.textSoft }: { at: readonly Star[]; fill?: string }) {
  return (
    <Sky width="390" height="844" viewBox="0 0 390 844" aria-hidden="true" overflow="visible" fill={fill}>
      {at.map(([x, y, r]) => (
        <circle key={`${x}-${y}`} cx={x} cy={y} r={r} />
      ))}
    </Sky>
  );
}
