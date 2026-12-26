'use client';

import { useState } from 'react';
import styled from 'styled-components';
import { Art, type ArtName } from '@/components/Art';
import { Button, ButtonLink } from '@/components/Button';
import { Frame } from '@/components/Frame';
import { Title } from '@/components/Title';
import { ranks } from '@/data/ranks';
import { daysToReturn } from '@/features/account/closing';
import { closeAccount, reopenAccount, setPaused, useMember } from '@/features/account/useMember';
import { useTerms } from '@/features/pricing/TermsProvider';
import { useScore } from '@/features/ranks/useScore';
import { Robot } from '@/features/robot/Robot';
import { accountName, beingChecked, usableAccounts } from '@/features/wallet/ledger';
import { paths } from '@/features/wallet/paths';
import { useWallet } from '@/features/wallet/useWallet';
import { addDays, monthAndDay } from '@/lib/dates';
import { formatMoney, shortMoney } from '@/lib/money';
import { color, fit, rem } from '@/theme';
import { HoldButton } from './HoldButton';
import { accountPaths } from './paths';

const Helper = styled(Robot)`
  margin: ${fit(-30, -14)} auto 0;
`;

const Heading = styled(Title)`
  margin: ${fit(4, 18)} 0 ${fit(8, 26)};
  text-align: center;
`;

const List = styled.ul`
  margin: 0 2px ${fit(8, 24)};

  li { display: flex; align-items: center; gap: 16px; min-height: ${fit(64, 74)}; padding: 4px 0; }
  img { flex: none; object-fit: contain; }
  span { color: ${color.textSoft}; font-size: ${rem(16)}; line-height: 1.3; }
  b { display: block; margin-bottom: 2px; color: ${color.white}; font-size: ${rem(19)}; }
`;

const Actions = styled.div`
  display: grid;
  gap: 14px;
  margin-top: auto;

  p { min-height: ${rem(42)}; color: ${color.textDim}; font-size: ${rem(15)}; line-height: 1.4; text-align: center; text-wrap: balance; }
`;

type Fact = { art: ArtName; title: string; text: string };

export function CloseScreen() {
  const { first } = useTerms();
  const { rank, paused, closedAt } = useMember();
  const { wallet, balance } = useWallet();
  const { total } = useScore();
  /** How far the button has been held. The robot fades with it. */
  const [held, setHeld] = useState(0);

  const closed = closedAt !== null;
  const to = usableAccounts(wallet)[0];
  const last = wallet.withdrawals.findLast((w) => w.closing);
  const checking = beingChecked(wallet);
  const needsBank = balance > 0 && !to;

  const money: Fact = balance
    ? { art: 'gem', title: `You’ll get your ${formatMoney(balance)}`, text: to ? `Sent to your bank, even under ${shortMoney(first)}` : 'Add a bank first, so it has somewhere to go' }
    : { art: 'gem', title: 'Your wallet is empty', text: 'There’s nothing to pay out' };
  const before: Fact[] = [
    { ...money, text: checking ? `${money.text}. ${formatMoney(checking)} more follows if it passes its check` : money.text },
    { art: ranks.find((r) => r.name === rank)!.art, title: `You’ll lose ${rank}`, text: `And your score of ${total}` },
    { art: 'shield', title: 'Your details get deleted', text: `After ${daysToReturn} days, except payment records the law makes us keep` },
  ];
  const after: Fact[] = [
    ...(last
      ? [
          last.returnedAt
            ? { art: 'bank' as const, title: `${formatMoney(last.amount)} came back`, text: 'Your bank said no. Come back to send it again' }
            : { art: 'bank' as const, title: `${formatMoney(last.amount)} ${last.arrivedAt ? 'has arrived' : 'is on its way'}`, text: `To ${accountName(last.to).replace(/^./, (c) => `your ${c.toLowerCase()}`)}` },
        ]
      : []),
    { art: 'shield', title: `${daysToReturn} days to come back`, text: 'Then your details are deleted' },
  ];

  const foot = closed
    ? `Sign in any time before ${monthAndDay(addDays(new Date(closedAt), daysToReturn))} to undo this.`
    : paused
      ? 'No ads and no messages until you’re back.'
      : 'A break stops ads and messages. You keep everything.';

  return (
    <Frame
      back={closed ? '/login' : accountPaths.information}
      backLabel={closed ? 'Sign out' : undefined}
      bottom={30}
    >
      <Helper mood={closed ? 'asleep' : held ? 'sad' : 'idle'} width={196} preload style={{ width: fit(124, 196) }} />
      <Heading $size={38} aria-live="polite">
        {closed ? 'Account' : 'Before'} <b>{closed ? 'closed' : 'you go'}</b>
      </Heading>
      <List>
        {(closed ? after : before).map((f) => (
          <li key={f.title}>
            <Art name={f.art} alt="" width={52} loading="eager" style={{ height: 52 }} />
            <span>
              <b>{f.title}</b>
              {f.text}
            </span>
          </li>
        ))}
      </List>
      <Actions>
        {closed ? (
          <Button onClick={reopenAccount}>I’ve changed my mind</Button>
        ) : (
          <>
            <Button $tone="white" $size={18} aria-pressed={paused} onClick={() => setPaused(!paused)}>
              {paused ? 'Paused. Tap to wake me up' : 'Just take a break'}
            </Button>
            {needsBank ? (
              <ButtonLink href={`${paths.bank}?for=closing`} $tone="glass" $size={18}>
                Add a bank to close my account
              </ButtonLink>
            ) : (
              <HoldButton onProgress={setHeld} onHeld={closeAccount}>
                Hold to close my account
              </HoldButton>
            )}
          </>
        )}
        <p aria-live="polite">{foot}</p>
      </Actions>
    </Frame>
  );
}
