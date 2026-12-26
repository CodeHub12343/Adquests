'use client';

import Link from 'next/link';
import { useState } from 'react';
import styled from 'styled-components';
import { AppNav } from '@/components/AppNav';
import { Button, ButtonLink } from '@/components/Button';
import { Column, Screen, TopBar } from '@/components/Screen';
import { Stars } from '@/components/Stars';
import { useTerms } from '@/features/pricing/TermsProvider';
import { formatMoney, shortMoney } from '@/lib/money';
import { color, fit, motion, rem } from '@/theme';
import { HoldNote } from './HoldNote';
import { Horizon } from './Horizon';
import { beingChecked, takenOut } from './ledger';
import { paths } from './paths';
import { earnedThisMonth, lastSevenDays } from './receipts';
import { useWallet } from './useWallet';
import { WeekChart } from './WeekChart';

const Heading = styled.h1`
  font-size: ${rem(22)};
  font-weight: 800;
  font-style: italic;
`;

const TextLink = styled(Link)`
  display: flex;
  align-items: center;
  min-height: 44px;
  color: ${color.textDim};
  font-size: ${rem(16)};
  font-weight: 600;

  &:hover { color: ${color.white}; }
`;

const Have = styled.p`
  margin-top: ${fit(0, 12)};
  color: ${color.textSoft};
  font-size: ${rem(17)};
  font-weight: 500;

  b {
    display: block;
    margin-left: -4px;
    color: ${color.white};
    font-size: clamp(${rem(56)}, 23.6vw, ${rem(92)});
    font-weight: 200;
    line-height: 1;
    letter-spacing: -0.055em;
    font-variant-numeric: tabular-nums;
  }
  b[data-long] { font-size: clamp(${rem(44)}, 17.5vw, ${rem(68)}); }
`;

/** The planet rises a little behind the balance. */
const Rise = styled.div`
  flex: none;
  margin-top: ${fit(-14, -26)};
`;

/** Everything over the planet. */
const Below = styled.div`
  position: relative;
  display: flex;
  flex: 1;
  flex-direction: column;
`;

const Line = styled.p<{ $nudge: boolean }>`
  margin-top: ${fit(6, 8)};
  font-size: ${rem(17)};
  font-weight: 600;
  line-height: 1.3;
  ${({ $nudge }) => $nudge && 'animation-duration: 0.35s;'}
  animation-name: ${({ $nudge }) => ($nudge ? motion.shake : 'none')};

  a { display: inline-block; margin: -10px 0; padding: 10px 0; text-decoration: underline; text-underline-offset: 4px; }
`;

const Facts = styled.dl`
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  gap: 8px 16px;
  margin: ${fit(8, 16)} 0 ${fit(10, 22)};

  div { display: flex; flex-direction: column-reverse; justify-content: flex-end; }
  dt { margin-top: 3px; color: ${color.textDim}; font-size: ${rem(14)}; }
  dd { margin: 0; font-size: ${rem(25)}; font-weight: 300; line-height: 1.1; letter-spacing: -0.03em; }
`;

const Actions = styled.div`
  margin: 0 -2px auto;
  padding: ${fit(8, 14)} 0 ${fit(2, 20)};
`;

const stars = [[352, 124, 1.5], [300, 96, 1], [332, 206, 1.2], [210, 92, 1]] as const;

export function WalletScreen() {
  const { wallet, balance, left, withdrawn, progress, moving } = useWallet();
  const [now] = useState(() => new Date());
  /** How many times they've asked too early. Changing it plays the nudge again. */
  const [asked, setAsked] = useState(0);
  const money = formatMoney(balance);

  const goal = shortMoney(useTerms().first);
  const facts = [
    ['Being checked', beingChecked(wallet)],
    ['Earned this month', earnedThisMonth(wallet.entries, now)],
    ['Taken out', takenOut(wallet)],
  ] as const;

  const line = moving ? (
    <Link href={paths.track(moving.id)}>{formatMoney(moving.amount)} is on its way</Link>
  ) : !left ? (
    withdrawn ? 'Yours to take out whenever you like' : 'Your first withdrawal is open'
  ) : withdrawn ? (
    `${formatMoney(left)} to go before you can take more out`
  ) : asked ? (
    `You need ${goal} the first time`
  ) : (
    `${formatMoney(left)} to go for your first withdrawal`
  );

  return (
    <Screen>
      <Stars at={stars} fill={color.textSoft} />
      <Column $side={24} $bottom={18}>
        <TopBar>
          <Heading>Wallet</Heading>
          <TextLink href={paths.activity}>All activity</TextLink>
        </TopBar>
        <HoldNote />
        <Have>
          You have <b data-long={money.length > 7 || undefined}>{money}</b>
        </Have>
        <Rise>
          <Horizon flag={goal} progress={progress} open={withdrawn || !left} label={withdrawn ? `You’ve passed the ${goal} needed for a first withdrawal` : `${money} of the ${goal} needed for a first withdrawal`} />
        </Rise>
        <Below>
          <Line key={asked} aria-live="polite" $nudge={asked > 0}>
            {line}
          </Line>
          <Facts>
            {facts.map(([name, amount]) => (
              <div key={name}>
                <dt>{name}</dt>
                <dd>{formatMoney(amount)}</dd>
              </div>
            ))}
          </Facts>
          <WeekChart days={lastSevenDays(wallet.entries, now)} />
          <Actions>
            {left ? (
              <>
                <ButtonLink href="/app/dashboard">{!balance ? 'Find my first ad' : withdrawn ? 'Find my next ad' : `Earn the last ${formatMoney(left)}`}</ButtonLink>
                <Button $tone="quiet" $height={46} $size={16} onClick={() => setAsked(asked + 1)}>
                  Take money out
                </Button>
              </>
            ) : (
              <ButtonLink href={paths.amount}>Take money out</ButtonLink>
            )}
          </Actions>
          <AppNav />
        </Below>
      </Column>
    </Screen>
  );
}
