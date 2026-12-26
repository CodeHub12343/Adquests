'use client';

import styled, { css, keyframes } from 'styled-components';
import { Art } from '@/components/Art';
import { color, motion } from '@/theme';

/** Marks around the face. They fill as it turns. */
export const spokes = 48;

const turn = keyframes`
  0%, 100% { transform: rotateY(0); }
  25% { transform: rotateY(-26deg) translateX(-8px); }
  75% { transform: rotateY(26deg) translateX(8px); }
`;

const Ring = styled.div`
  position: absolute;
  left: 65px;
  top: 2px;
  width: 260px;
  height: 260px;
  perspective: 700px;

  path { stroke: ${color.trackIcon}; stroke-width: 4; stroke-linecap: round; transition: stroke 0.2s; }
  path[data-seen] { stroke: ${color.money}; }
`;

const Face = styled(Art)<{ $stage: string }>`
  position: absolute;
  left: 34px;
  top: 42px;
  ${({ $stage }) =>
    $stage === 'look'
      ? css`
          animation: ${turn} 3s ease-in-out infinite;
        `
      : $stage === 'done' &&
        css`
          animation: ${motion.nod} 0.9s;
        `}
`;

export function FaceRing({ seen, stage }: { seen: number; stage: 'face' | 'look' | 'done' | 'card' | 'scan' }) {
  return (
    <Ring role="progressbar" aria-label="Face check" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round((seen / spokes) * 100)}>
      <svg width="260" height="260" viewBox="0 0 260 260" aria-hidden="true">
        {Array.from({ length: spokes }, (_, i) => (
          <path key={i} d="M130 6 V20" data-seen={i < seen || undefined} transform={`rotate(${(i * 360) / spokes} 130 130)`} />
        ))}
      </svg>
      <Face name={stage === 'done' ? 'smile' : 'head'} alt="" width={192} loading="eager" $stage={stage} />
    </Ring>
  );
}
