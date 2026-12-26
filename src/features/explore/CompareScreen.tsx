'use client';

import { useState } from 'react';
import styled from 'styled-components';
import { Art } from '@/components/Art';
import { ButtonLink } from '@/components/Button';
import { Frame } from '@/components/Frame';
import { findAd } from '@/data/ads';
import { comparison } from '@/data/comparison';
import { maxReward } from '@/features/ads/milestones';
import { formatMoney } from '@/lib/money';
import { color, fit, motion, rem } from '@/theme';
import { explorePaths } from './paths';

const Heading = styled.h1`
  position: absolute;
  inset: 0 48px;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: ${rem(19)};
  font-weight: 700;
  pointer-events: none;
`;

const Pair = styled.div`
  display: flex;
  flex: none;
  justify-content: space-between;
  height: ${fit(128, 194)};
  margin: ${fit(0, 8)} -6px 0;
  perspective: 700px;

  /* Taller than the row, so the names overlap the bottom of the phones. */
  img { height: ${fit(150, 231)}; }
  img:first-child { animation: ${motion.turnLeft} 7s ease-in-out infinite; }
  img:last-child { animation: ${motion.turnRight} 7s ease-in-out infinite; }
`;

const Names = styled.div`
  position: relative;
  display: flex;
  justify-content: space-between;
  margin: 0 2px ${fit(6, 16)};
  font-size: ${rem(34)};
  font-weight: 800;
  font-style: italic;
  line-height: 1;
  letter-spacing: -0.02em;
`;

const Fact = styled.button`
  display: grid;
  grid-template-columns: 1fr 1fr;
  align-content: center;
  row-gap: 8px;
  width: calc(100% + 24px);
  min-height: ${fit(58, 66)};
  margin: 0 -12px;
  padding: 6px 14px;
  border-radius: 22px;
  transition: background-color 0.2s;

  &:hover { background: rgba(255, 255, 255, 0.074); }
  &[aria-pressed='true'] { background: rgba(255, 255, 255, 0.12); }
  :root[data-contrast] &[aria-pressed='true'] { box-shadow: inset 0 0 0 1.5px #fff; }
`;

const Values = styled.span`
  display: grid;
  grid-column: 1 / -1;
  grid-template-columns: 1fr auto 1fr;
  align-items: baseline;
  color: ${color.textSoft};
  font-size: ${rem(16)};

  b { color: ${color.white}; font-size: ${rem(19)}; text-align: left; }
  b:last-child { text-align: right; }
`;

/** Bars grow outwards from the middle, with a small gap between them. */
const Bar = styled.span`
  display: flex;

  span { height: 10px; transition: width 0.5s cubic-bezier(0.2, 0.9, 0.3, 1); }
  &:nth-child(2) { justify-content: flex-end; padding-right: 1px; }
  &:nth-child(2) span { border-radius: 4px 0 0 4px; }
  &:nth-child(3) { padding-left: 1px; }
  &:nth-child(3) span { border-radius: 0 4px 4px 0; }
`;

const Says = styled.div`
  display: flex;
  align-items: center;
  gap: 14px;
  min-height: 66px;
  margin: ${fit(4, 14)} 0 ${fit(6, 18)};
  font-size: ${rem(18)};
  font-weight: 500;
  line-height: 1.35;
`;

const Paid = styled.p`
  margin: 0 2px ${fit(12, 24)};
  color: ${color.textDim};
  font-size: ${rem(14)};
  line-height: 1.4;
`;

const { left, right, facts } = comparison;

export function CompareScreen() {
  const [picked, setPicked] = useState(0);
  const a = findAd(left.ad)!;
  const b = findAd(right.ad)!;

  return (
    <Frame back={explorePaths.search('Phone ads')} backLabel="Back to search" top={<Heading>Side by side</Heading>}>
      <Pair>
        <Art name={a.art} alt={a.alt} width={158} preload style={{ width: 'auto', height: undefined }} />
        <Art name={b.art} alt={b.alt} width={158} preload style={{ width: 'auto', height: undefined }} />
      </Pair>
      <Names>
        <span>{left.name}</span>
        <span>{right.name}</span>
      </Names>
      <div role="group" aria-label="Facts">
        {facts.map((f, i) => {
          const most = Math.max(f.left, f.right);
          return (
            <Fact key={f.name} type="button" aria-pressed={i === picked} aria-label={`${f.name}: ${left.name} ${f.show(f.left)}, ${right.name} ${f.show(f.right)}`} onClick={() => setPicked(i)}>
              <Values>
                <b>{f.show(f.left)}</b>
                {f.name}
                <b>{f.show(f.right)}</b>
              </Values>
              <Bar>
                <span style={{ width: `${(f.left / most) * 100}%`, background: left.bar }} />
              </Bar>
              <Bar>
                <span style={{ width: `${(f.right / most) * 100}%`, background: right.bar }} />
              </Bar>
            </Fact>
          );
        })}
      </div>
      <Says>
        <Art name="smile" alt="" width={66} loading="eager" style={{ flex: 'none' }} />
        <p aria-live="polite">{facts[picked]!.says}</p>
      </Says>
      <Paid>Each brand approved its facts. Both pay to be here.</Paid>
      <ButtonLink href={`/app/advertisements/${a.id}`} style={{ marginTop: 'auto' }}>
        See {left.name}’s ad, {formatMoney(maxReward(a))}
      </ButtonLink>
    </Frame>
  );
}
