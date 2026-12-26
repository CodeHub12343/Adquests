'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import styled from 'styled-components';
import { Art } from '@/components/Art';
import { Button } from '@/components/Button';
import { Choices } from '@/components/Choices';
import { Frame } from '@/components/Frame';
import { Pills } from '@/components/Pills';
import { Redirect } from '@/components/Redirect';
import { useStanding } from '@/features/account/money';
import { useMember } from '@/features/account/useMember';
import { accountName, arrivesIn, type Account } from '@/features/wallet/ledger';
import { paths } from '@/features/wallet/paths';
import { useWallet } from '@/features/wallet/useWallet';
import { formatMoney, shortMoney, type Cents } from '@/lib/money';
import { color, fit, rem } from '@/theme';
import { AmountDial } from './AmountDial';
import { editRequest, useRequest } from './useRequest';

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

const Amount = styled.p<{ $long: boolean }>`
  margin-top: ${fit(4, 28)};
  font-size: ${({ $long }) => ($long ? `clamp(${rem(44)}, 17.5vw, ${rem(68)})` : `clamp(${rem(56)}, 23.6vw, ${rem(92)})`)};
  font-weight: 200;
  line-height: 1;
  letter-spacing: -0.055em;
  text-align: center;
  font-variant-numeric: tabular-nums;
`;

const Keep = styled.p`
  margin: 4px 0 ${fit(4, 14)};
  color: ${color.textSoft};
  font-size: ${rem(17)};
  text-align: center;
`;

const Quick = styled(Pills)`
  flex-wrap: nowrap;
  gap: 10px;
  margin-top: ${fit(2, 10)};

  button { flex: 1; min-height: 48px; padding: 0 10px; }
`;

const Where = styled.section`
  margin: ${fit(8, 28)} -8px ${fit(4, 16)};

  h2 { margin: 0 10px 8px; font-size: ${rem(17)}; font-weight: 700; }
`;

const Way = styled.span`
  display: flex;
  align-items: center;
  gap: 12px;
  margin-left: -6px;

  > :first-child { flex: none; margin: 0 5px; }
  > span:last-child { font-size: ${rem(18)}; font-weight: 700; }
`;

const Card = styled.span`
  position: relative;
  width: 56px;
  height: 36px;
  border-radius: 8px;
  background: ${color.coral};
  transform: perspective(200px) rotateY(-24deg) rotateX(12deg);

  &::after {
    content: '';
    position: absolute;
    left: 8px;
    top: 12px;
    width: 12px;
    height: 9px;
    border-radius: 2px;
    background: ${color.shell};
  }
`;

const Other = styled(Link)`
  display: flex;
  align-items: center;
  min-height: 46px;
  padding: 0 10px;
  font-size: ${rem(16)};
  font-weight: 600;

  &:hover { text-decoration: underline; text-underline-offset: 4px; }
`;

const describe = (account: Account) => (
  <Way>
    {account.kind === 'card' ? <Card /> : <Art name="bank" alt="" width={56} loading="eager" />}
    <span>
      {accountName(account)}
      <small>{arrivesIn(account)}, free</small>
    </span>
  </Way>
);

export function AmountScreen() {
  const router = useRouter();
  const { idChecked } = useMember();
  const { pay } = useStanding();
  const { balance, minimum, left } = useWallet();
  const { accounts, to, amount } = useRequest();
  /** The amount while the dial is turning. It's only saved when it stops. */
  const [turning, setTurning] = useState<Cents | null>(null);

  if (left) return <Redirect to={paths.wallet} />;

  const shown = turning ?? amount;
  const money = formatMoney(shown);
  const settle = (value: Cents) => {
    setTurning(null);
    editRequest({ amount: value });
  };
  const carryOn = () => {
    editRequest({ amount: shown, accountId: to?.id ?? null });
    router.push(!to || pay === 'shut' ? paths.bank : idChecked ? paths.send : pay === 'here' ? paths.identity : paths.bank);
  };

  return (
    <Frame back={paths.wallet} backLabel="Back to wallet" top={<Heading>How much?</Heading>}>
      <Amount $long={money.length > 7}>{money}</Amount>
      <Keep>{shown >= balance ? 'That’s all of it' : `You’ll keep ${formatMoney(balance - shown)} in your wallet`}</Keep>
      <AmountDial value={shown} least={minimum} most={balance} onTurn={setTurning} onSettle={settle} />
      <Quick>
        {minimum < balance && (
          <button type="button" aria-pressed={shown === minimum} onClick={() => settle(minimum)}>
            {shortMoney(minimum)}, the minimum
          </button>
        )}
        <button type="button" aria-pressed={shown === balance} onClick={() => settle(balance)}>
          All of it
        </button>
      </Quick>
      <Where>
        <h2>Send it to</h2>
        {accounts.length > 0 && (
          <Choices
            label="Send it to"
            height={80}
            gap={8}
            outlined
            options={accounts.map((a) => ({ value: a.id, label: describe(a) }))}
            value={to?.id ?? null}
            onChange={(accountId) => editRequest({ accountId })}
          />
        )}
        <Other href={paths.bank}>{accounts.length ? 'Use a different bank account' : 'Add your bank account'}</Other>
      </Where>
      <Button style={{ marginTop: 'auto' }} onClick={carryOn}>
        {to ? 'Carry on' : 'Add my bank'}
      </Button>
    </Frame>
  );
}
