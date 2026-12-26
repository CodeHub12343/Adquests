'use client';

import type { ReactNode } from 'react';
import styled from 'styled-components';
import { fit, ratio, rem } from '@/theme';

type Size = { $w: number; $h: number; $min: number };

const scale = ({ $w, $h, $min }: Size) => `min(1, ${ratio('100vw', `${$w}px`)}, ${ratio(fit(Math.round($h * $min), $h), `${$h}px`)})`;

const Frame = styled.div<Size>`
  position: relative;
  flex: none;
  height: ${({ $h }) => $h}px;
  height: calc(${({ $h }) => $h}px * ${scale});
`;

const Stage = styled.div<Size>`
  position: absolute;
  left: 50%;
  top: 0;
  width: ${({ $w }) => $w}px;
  height: ${({ $h }) => $h}px;
  margin-left: ${({ $w }) => -$w / 2}px;
  transform-origin: 50% 0;
  --scene: ${scale};
  transform: scale(var(--scene));
`;

/** A font size inside a Scene that never looks smaller than `least` once the picture shrinks. */
export const sceneText = (full: number, least = 13) => `max(${rem(full)}, calc(${rem(least)} / var(--scene)))`;

type Props = {
  width: number;
  height: number;
  /** The smallest it may shrink to on short screens, from 0 to 1. */
  min?: number;
  className?: string;
  children: ReactNode;
};

/** A picture laid out in fixed pixels, shrunk as one piece to fit narrow or short screens. */
export function Scene({ width, height, min = 0.7, className, children }: Props) {
  const size = { $w: width, $h: height, $min: min };
  return (
    <Frame {...size} className={className}>
      <Stage {...size}>{children}</Stage>
    </Frame>
  );
}
