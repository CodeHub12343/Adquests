'use client';

import type { ReactNode } from 'react';
import styled from 'styled-components';
import { color } from '@/theme';
import type { PartId } from './score';

const centre = 145;
const radius = 122;

const point = (share: number) => {
  const angle = ((share / 100) * 360 - 90) * (Math.PI / 180);
  return `${(centre + radius * Math.cos(angle)).toFixed(2)} ${(centre + radius * Math.sin(angle)).toFixed(2)}`;
};
const arc = (from: number, to: number) => `M${point(from)} A${radius} ${radius} 0 ${to - from > 50 ? 1 : 0} 1 ${point(to)}`;

const Ring = styled.svg`
  position: absolute;
  left: 50px;
  top: 6px;
  overflow: visible;
  fill: none;

  g { cursor: pointer; }
  path { stroke: ${color.trackIcon}; stroke-width: 18; transition: stroke-width 0.2s, stroke 0.2s; }
  path + path { stroke: ${color.moneyDim}; }
  g[data-on] path { stroke-width: 30; }
  g[data-on] path + path { stroke: ${color.money}; }
`;

const Middle = styled.div`
  position: absolute;
  left: 50px;
  top: 6px;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  width: 290px;
  height: 290px;
  pointer-events: none;
`;

type Part = { id: PartId; points: number; most: number };
type Props = { parts: readonly Part[]; chosen: PartId; onChoose: (id: PartId) => void; label: string; children: ReactNode };

/** The score as a ring. Each part's length is the most it can add, and the yellow is how far along it is. */
export function ScoreRing({ parts, chosen, onChoose, label, children }: Props) {
  let start = 0;
  const arcs = parts.map((part) => {
    const from = start + 0.7;
    const to = start + part.most - 0.7;
    start += part.most;
    return { ...part, track: arc(from, to), fill: part.points ? arc(from, from + ((to - from) * part.points) / part.most) : null };
  });
  return (
    <>
      <Ring width="290" height="290" viewBox="0 0 290 290" role="img" aria-label={label}>
        {arcs.map((a) => (
          <g key={a.id} data-on={a.id === chosen || undefined} onClick={() => onChoose(a.id)}>
            <path d={a.track} />
            {a.fill && <path d={a.fill} />}
          </g>
        ))}
      </Ring>
      <Middle>{children}</Middle>
    </>
  );
}
