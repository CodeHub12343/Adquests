'use client';

import { useRef, type CSSProperties, type PointerEvent, type ReactNode } from 'react';
import styled, { css } from 'styled-components';
import { prefersReducedMotion } from '@/lib/reducedMotion';
import { motion } from '@/theme';

/** Leans back, then stands up as it scrolls into view. Browsers without scroll animations just show it standing. */
export const standsUp = css`
  @supports (animation-timeline: view()) {
    transform-origin: 50% 100%;
    animation: ${motion.standUp} linear both;
    animation-timeline: view();
    animation-range: entry 0% entry 90%;
  }
`;

export const Stands = styled.div`
  ${standsUp}
`;

const Lean = styled.div`
  transform: perspective(1300px) rotateX(calc(var(--y, 0) * var(--most) * -1deg)) rotateY(calc(var(--x, 0) * var(--most) * 1deg));
  transform-style: preserve-3d;
  transition: transform 0.35s cubic-bezier(0.2, 0.8, 0.2, 1);
`;

type Props = {
  /** How far it leans, in degrees. */
  most?: number;
  className?: string;
  style?: CSSProperties;
  children: ReactNode;
};

/** Leans towards the mouse. Things inside can read `--x` and `--y` (-1 to 1) to move with it. */
export function Tilt({ most = 7, className, style, children }: Props) {
  const box = useRef<HTMLDivElement>(null);
  const lean = (x: number, y: number) => {
    box.current?.style.setProperty('--x', x.toFixed(3));
    box.current?.style.setProperty('--y', y.toFixed(3));
  };
  const follow = (e: PointerEvent<HTMLDivElement>) => {
    if (e.pointerType !== 'mouse' || prefersReducedMotion()) return;
    const at = e.currentTarget.getBoundingClientRect();
    lean(((e.clientX - at.left) / at.width) * 2 - 1, ((e.clientY - at.top) / at.height) * 2 - 1);
  };
  // The outer box stays still, so the lean never moves the edge out from under the mouse.
  return (
    <div className={className} style={style} onPointerMove={follow} onPointerLeave={() => lean(0, 0)}>
      <Lean ref={box} style={{ '--most': most } as CSSProperties}>
        {children}
      </Lean>
    </div>
  );
}
