'use client';

import styled from 'styled-components';
import { color } from '@/theme';

/** A point along the arc, from 0 at the start to 1 at the end. */
const at = (t: number) => ({ x: (1 - t) ** 2 * 6 + 2 * t * (1 - t) * 125 + t * t * 244, y: (1 - t) ** 2 * 40 + 2 * t * (1 - t) * -8 + t * t * 40 });
const n = (value: number) => value.toFixed(1);

const Arc = styled.svg`
  position: absolute;
  left: 50%;
  top: -8px;
  width: min(250px, calc(100% - 84px));
  height: 56px;
  overflow: visible;
  transform: translateX(-50%);
`;

type Props = { step: number; of: number };

/** Sign-up progress as a small orbit: the bright dot travels from step to step. */
export function Track({ step, of }: Props) {
  const here = (step - 1) / (of - 1);
  const dot = at(here);
  const done = Array.from({ length: 24 }, (_, i) => at((here * (i + 1)) / 24));

  return (
    <Arc viewBox="0 -6 250 56" role="img" aria-label={`Step ${step} of ${of}`}>
      <path d="M6 40 Q125 -8 244 40" stroke={color.trackIcon} strokeWidth="1.5" fill="none" />
      {step > 1 && <path d={`M6 40 L${done.map((p) => `${n(p.x)} ${n(p.y)}`).join(' L')}`} stroke={color.money} strokeWidth="3" fill="none" strokeLinecap="round" strokeLinejoin="round" />}
      {Array.from({ length: of }, (_, i) => {
        const p = at(i / (of - 1));
        return <circle key={i} cx={n(p.x)} cy={n(p.y)} r="2.6" fill={i < step ? color.money : color.edge} />;
      })}
      <circle cx={n(dot.x)} cy={n(dot.y)} r="9" fill={color.money} />
    </Arc>
  );
}
