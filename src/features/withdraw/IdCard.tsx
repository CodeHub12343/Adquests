'use client';

import styled, { css, keyframes } from 'styled-components';
import { Art } from '@/components/Art';
import { color, motion } from '@/theme';

const sweep = keyframes`0%, 100% { transform: translateY(0); } 50% { transform: translateY(196px); }`;

const Float = styled.div<{ $still: boolean }>`
  position: absolute;
  left: 32px;
  top: 20px;
  width: 326px;
  height: 206px;
  perspective: 900px;
  ${({ $still }) =>
    !$still &&
    css`
      animation: ${motion.bob} 5s ease-in-out infinite;
    `}
`;

const Card = styled.div`
  position: absolute;
  inset: 0;
  border-radius: 22px;
  background: ${color.shell};
  color: ${color.ink};
  box-shadow: inset 0 0 0 2px rgba(255, 255, 255, 0.8);
  transform-style: preserve-3d;
  transition: transform 0.3s ease-out;
`;

const Kind = styled.div`
  position: absolute;
  left: 18px;
  top: 16px;
  font-size: 15px;
  font-weight: 800;
`;

const Photo = styled.div`
  position: absolute;
  left: 18px;
  top: 46px;
  width: 104px;
  height: 126px;
  overflow: hidden;
  border-radius: 14px;
  background: ${color.raised};
  transform: translateZ(26px);

  img { position: absolute; left: -4px; top: 18px; max-width: none; }
`;

const Words = styled.div`
  position: absolute;
  left: 142px;
  right: 14px;
  top: 50px;
  transform: translateZ(14px);

  b {
    display: block;
    overflow: hidden;
    padding: 0 4px 6px 0;
    font-size: 26px;
    font-style: italic;
    font-weight: 800;
    line-height: 1.1;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  i { display: block; height: 9px; margin-top: 10px; border-radius: 5px; background: #C3CEC6; }
  i:first-of-type { background: #97AD9F; }
`;

const Seal = styled(Art)`
  position: absolute;
  right: 16px;
  bottom: 14px;
  transform: translateZ(40px);
`;

const Beam = styled.div`
  position: absolute;
  left: -10px;
  right: -10px;
  top: 0;
  height: 6px;
  border-radius: 3px;
  background: ${color.money};
  animation: ${sweep} 1.7s ease-in-out infinite;
`;

const Corners = styled.svg`
  position: absolute;
  left: 10px;
  top: 0;
  fill: none;
  stroke-width: 4;
  stroke-linecap: round;
  stroke-linejoin: round;
  transition: stroke 0.3s;
`;

type Props = { name: string; kind: string; tilt: { x: number; y: number }; scanning: boolean };

/** A sample card that leans towards the pointer and lies flat to be read. */
export function IdCard({ name, kind, tilt, scanning }: Props) {
  return (
    <div role="img" aria-label={scanning ? `Your ${kind} being read` : `A sample ${kind}`}>
      <Float $still={scanning}>
        <Card style={{ transform: scanning ? 'none' : `rotateY(${tilt.x.toFixed(1)}deg) rotateX(${tilt.y.toFixed(1)}deg)` }}>
          <Kind>{kind}</Kind>
          <Photo>
            <Art name="smile" alt="" width={112} loading="eager" />
          </Photo>
          <Words>
            <b>{name}</b>
            <i style={{ width: 150 }} />
            <i style={{ width: 116 }} />
            <i style={{ width: 134 }} />
          </Words>
          <Seal name="gem" alt="" width={40} loading="eager" />
          {scanning && <Beam />}
        </Card>
      </Float>
      <Corners width="370" height="250" viewBox="0 0 370 250" stroke={scanning ? color.money : color.edge}>
        <path d="M4 40 V22 A18 18 0 0 1 22 4 H40 M330 4 H348 A18 18 0 0 1 366 22 V40 M366 210 V228 A18 18 0 0 1 348 246 H330 M40 246 H22 A18 18 0 0 1 4 228 V210" />
      </Corners>
    </div>
  );
}
