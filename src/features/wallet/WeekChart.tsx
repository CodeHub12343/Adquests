'use client';

import { useState } from 'react';
import styled from 'styled-components';
import { formatMoney, sum, type Cents } from '@/lib/money';
import { color, fit, rem } from '@/theme';

const Head = styled.div`
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  min-height: 24px;
  color: ${color.textSoft};
  font-size: ${rem(15)};

  h2 { color: ${color.white}; font-size: ${rem(17)}; font-weight: 700; }
`;

const Days = styled.div`
  position: relative;
  display: grid;
  grid-template-columns: repeat(7, minmax(0, 1fr));
  height: ${fit(96, 156)};
  margin: 0 -6px;

  &::before {
    content: '';
    position: absolute;
    left: 6px;
    right: 6px;
    bottom: 29px;
    height: 1px;
    background: rgba(255, 255, 255, 0.22);
  }
`;

const Day = styled.button`
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: center;
  padding-top: 10px;
  color: ${color.textDim};
  font-size: ${rem(14)};
  font-weight: 500;

  &[aria-pressed='true'] { color: ${color.white}; font-weight: 800; }
  &:hover i { filter: brightness(1.2); }

  > span:first-child { display: flex; flex: 1; align-items: flex-end; min-height: 0; }
  > span:last-child { height: 30px; padding-top: 7px; line-height: 1.2; }
`;

const Bar = styled.i<{ $tone: 'bright' | 'dim' | 'none' }>`
  display: block;
  width: 20px;
  min-height: 3px;
  border-radius: 4px 4px 0 0;
  background: ${({ $tone }) => ({ bright: color.money, dim: color.moneyDim, none: color.edge })[$tone]};
  transition: height 0.5s cubic-bezier(0.2, 0.9, 0.3, 1), background-color 0.2s;
`;

type Props = { days: readonly { name: string; amount: Cents }[] };

/** What was earned on each of the last seven days. Tap a day to read it. */
export function WeekChart({ days }: Props) {
  const [chosen, choose] = useState<number | null>(null);
  const most = Math.max(...days.map((d) => d.amount), 1);
  const total = sum(days.map((d) => d.amount));
  const day = chosen === null ? null : days[chosen];
  const amount = day ? day.amount : total;

  return (
    <section>
      <Head>
        <h2>{day ? day.name : 'Last 7 days'}</h2>
        <span aria-live="polite">{amount ? `You earned ${formatMoney(amount)}` : 'Nothing earned'}</span>
      </Head>
      <Days role="group" aria-label="Earned each day">
        {days.map((d, i) => (
          <Day
            key={d.name}
            type="button"
            onClick={() => choose(i)}
            onPointerEnter={(e) => e.pointerType === 'mouse' && choose(i)}
            aria-pressed={chosen === i}
            aria-label={`${d.name}, ${formatMoney(d.amount)}`}
          >
            <span>
              <Bar $tone={!d.amount ? 'none' : chosen === null || chosen === i ? 'bright' : 'dim'} style={{ height: `${(d.amount / most) * 100}%` }} />
            </span>
            <span>{d.name.slice(0, 3)}</span>
          </Day>
        ))}
      </Days>
    </section>
  );
}
