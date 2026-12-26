'use client';

import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useState } from 'react';
import styled, { css } from 'styled-components';
import { Art, type ArtName } from '@/components/Art';
import { BackLink } from '@/components/BackLink';
import { Pills } from '@/components/Pills';
import { Column, Screen, TopBar } from '@/components/Screen';
import { Title } from '@/components/Title';
import { useTerms } from '@/features/pricing/TermsProvider';
import { formatMoney, shortMoney } from '@/lib/money';
import { color, fit, rem } from '@/theme';
import { accountName } from './ledger';
import { paths } from './paths';
import { activityByDay, receiptsOf, show, summaryOf, withdrawalStatus, type Receipt, type Show } from './receipts';
import { ReceiptSheet, waitingColor } from './ReceiptSheet';
import { useWallet } from './useWallet';

const Tabs = styled(Pills)`
  margin: ${fit(10, 16)} 0 ${fit(4, 14)};
`;

const Day = styled.section`
  margin: 0 -12px;

  h2 {
    display: flex;
    justify-content: space-between;
    padding: 14px 14px 4px;
    color: ${color.textDim};
    font-size: ${rem(15)};
    font-weight: 600;
  }
`;

const row = css`
  display: flex;
  align-items: center;
  gap: 12px;
  width: 100%;
  min-height: 72px;
  padding: 4px 14px 4px 8px;
  border-radius: 24px;
  text-align: left;
  transition: background-color 0.2s;

  &:hover { background: rgba(255, 255, 255, 0.099); }

  > span { flex: 1; color: ${color.textDim}; font-size: ${rem(15)}; }
  strong { display: block; margin-bottom: 1px; color: ${color.white}; font-size: ${rem(18)}; font-weight: 700; }
  b { font-size: ${rem(21)}; font-weight: 500; letter-spacing: -0.02em; }
`;
const RowButton = styled.button`${row}`;
const RowLink = styled(Link)`${row}`;

const Picture = styled(Art)`
  flex: none;
  object-fit: contain;
`;

const Empty = styled.div`
  padding: ${fit(20, 60)} 16px;
  font-size: ${rem(20)};
  font-weight: 600;
  line-height: 1.35;
  text-align: center;
  text-wrap: balance;

  img { margin: 0 auto 10px; }
`;

const RowText = ({ art, title, note, amount, tone }: { art: ArtName; title: string; note: string; amount: string; tone: string }) => (
  <>
    <Picture name={art} alt="" width={62} style={{ height: 54 }} />
    <span>
      <strong>{title}</strong>
      {note}
    </span>
    <b style={{ color: tone }}>{amount}</b>
  </>
);

const nothing: Record<Show, string> = {
  all: 'Nothing here yet. Your first reward shows up the moment you earn it.',
  checking: 'Nothing is being checked right now.',
  out: 'Nothing taken out yet.',
};

export function ActivityScreen() {
  const { wallet } = useWallet();
  const { first } = useTerms();
  const [now] = useState(() => new Date());
  const [filter, setFilter] = useState<Show>('all');
  /** A notification can open one receipt straight away. */
  const asked = useSearchParams().get('receipt');
  const [open, setOpen] = useState<Receipt | null>(() => receiptsOf(wallet.entries).find((r) => r.id === asked) ?? null);
  const days = activityByDay(wallet, filter, now);

  return (
    <Screen>
      <Column $top={46}>
        <TopBar>
          <BackLink href={paths.wallet} label="Back to wallet" />
        </TopBar>
        <Title $size={38} style={{ margin: `${fit(0, 8)} 2px 0` }}>
          Every <b>cent</b>
        </Title>
        <Tabs role="group" aria-label="Show">
          {(Object.keys(show) as Show[]).map((s) => (
            <button key={s} type="button" aria-pressed={s === filter} onClick={() => setFilter(s)}>
              {show[s]}
            </button>
          ))}
        </Tabs>
        {days.map(({ day, earned, items }) => (
          <Day key={day}>
            <h2>
              <span>{day}</span> <span>{earned > 0 && `+${formatMoney(earned)}`}</span>
            </h2>
            {items.map((item) =>
              'receipt' in item ? (
                <RowButton key={item.receipt.id} type="button" onClick={() => setOpen(item.receipt)}>
                  <RowText
                    art={item.receipt.art}
                    title={item.receipt.name}
                    note={summaryOf(item.receipt)}
                    amount={`${item.receipt.checking ? '' : '+'}${formatMoney(item.receipt.amount)}`}
                    tone={item.receipt.checking ? waitingColor : color.moneySoft}
                  />
                </RowButton>
              ) : (
                <RowLink key={item.withdrawal.id} href={paths.track(item.withdrawal.id)}>
                  <RowText
                    art="bank"
                    title={accountName(item.withdrawal.to)}
                    note={withdrawalStatus(item.withdrawal)}
                    amount={item.withdrawal.returnedAt ? '$0.00' : formatMoney(-item.withdrawal.amount)}
                    tone={color.white}
                  />
                </RowLink>
              ),
            )}
          </Day>
        ))}
        {!days.length && (
          <Empty>
            <Art name={filter === 'out' ? 'bank' : 'gem'} alt="" width={filter === 'out' ? 170 : 120} />
            <p>
              {nothing[filter]}
              {filter === 'out' && ` Your first withdrawal opens at ${shortMoney(first)}.`}
            </p>
          </Empty>
        )}
      </Column>
      <ReceiptSheet receipt={open} onClose={() => setOpen(null)} />
    </Screen>
  );
}
