'use client';

import Link from 'next/link';
import styled from 'styled-components';
import { maxReward } from '@/features/ads/milestones';
import { formatMoney } from '@/lib/money';
import { color, rem } from '@/theme';
import { join, Live, Screen, Top, type Show } from './shared';

const Masthead = styled.p`
  position: absolute;
  inset: 40px 0 auto;
  font-family: var(--hero-magazine), serif;
  font-size: 45cqw;
  font-weight: 800;
  line-height: 1;
  letter-spacing: -0.055em;
  text-align: center;
  text-indent: -0.05em;
`;

const Edge = styled.p`
  position: absolute;
  z-index: 1;
  right: 20px;
  top: calc(38px + 50cqw);
  font-size: ${rem(15)};
  font-weight: 700;
  letter-spacing: 0.02em;

  @container hero (max-height: 660px) { display: none; }
`;

const Stand = styled(Live)`
  position: absolute;
  z-index: 2;
  left: 47%;
  bottom: 226px;
  width: min(114cqw, calc((100cqh - 226px - 134px) * 1.36));
  transform: translate(-50%, 24%);
`;

const Cover = styled.div`
  position: absolute;
  z-index: 3;
  inset: auto 0 0;
  height: 226px;
  padding: 16px 20px 18px;
  background: ${color.shell};
  color: ${color.ink};

  h1 { font-family: var(--hero-magazine), serif; font-size: ${rem(39)}; font-weight: 600; font-style: italic; line-height: 0.98; letter-spacing: -0.035em; text-wrap: balance; }
  > div { display: grid; grid-template-columns: 1fr 118px; gap: 14px; position: absolute; inset: auto 20px 18px; }
  a { ${join} background: ${color.ink}; color: ${color.white}; min-height: 78px; font-family: var(--hero-magazine), serif; font-size: ${rem(25)}; font-weight: 600; font-style: italic; }
`;

/** The price on this cover is what you're paid. */
const Barcode = styled.div`
  display: grid;
  align-content: space-between;
  height: 78px;
  padding: 7px 9px 3px;
  background: ${color.white};

  svg { width: 100%; height: 36px; }
  output { font-size: ${rem(21)}; font-weight: 800; letter-spacing: -0.03em; text-align: center; }
`;

const bars = [3, 1, 2, 1, 1, 3, 1, 2, 4, 1, 1, 2, 3, 1, 1, 1, 2, 4, 1, 2, 1, 3, 1, 1];

export function Magazine({ show }: { show: Show }) {
  let x = 0;
  return (
    <Screen ref={show.space} $fill={color.brick} $ink={color.shell}>
      <Top />
      <Masthead aria-hidden="true">Paid</Masthead>
      <Edge>Stop early, keep the money</Edge>
      <Stand show={show} />
      <Cover>
        <h1>Paid to look. Paid more to be honest.</h1>
        <div>
          <Link href="/join">Join free</Link>
          <Barcode>
            <svg viewBox="0 0 88 36" preserveAspectRatio="none" aria-hidden="true">
              {bars.map((w, i) => {
                const at = x;
                x += w + (i % 3 ? 1.6 : 2.6);
                return <rect key={i} x={at} width={w} height="36" fill="currentColor" />;
              })}
            </svg>
            <output aria-label={`This ad pays ${formatMoney(maxReward(show.ad))}`}>+{formatMoney(maxReward(show.ad))}</output>
          </Barcode>
        </div>
      </Cover>
    </Screen>
  );
}
