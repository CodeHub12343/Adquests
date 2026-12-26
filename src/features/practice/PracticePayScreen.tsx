'use client';

import { useState } from 'react';
import styled from 'styled-components';
import { Button, ButtonLink } from '@/components/Button';
import { Column, Screen } from '@/components/Screen';
import { api } from '@/lib/api';
import { brand } from '@/lib/brand';
import { formatMoney, shortMoney } from '@/lib/money';
import type { PracticePayment } from '@/server/pay/practice';
import { color, layer, rem } from '@/theme';
import { Pretend, Words } from './parts';

const Amount = styled.h1`
  margin: 4px 2px 0;
  font-size: ${rem(64)};
  font-weight: 300;
  letter-spacing: -0.05em;
  line-height: 1.05;
`;

const Paper = styled.dl`
  margin: 0 0 auto;
  border-top: 1.5px solid ${layer.line};
  font-size: ${rem(17)};

  div { display: flex; justify-content: space-between; gap: 16px; padding: 15px 2px; border-bottom: 1.5px solid ${layer.line}; }
  dt { color: ${color.textSoft}; }
  dd { margin: 0; font-weight: 700; text-align: right; }
`;

const Buttons = styled.div`
  display: grid;
  gap: 10px;
  margin-top: 28px;
`;

/** SAMPLE: where a real payment company's page would be. There's nowhere to type a card number, so nobody can give us one. */
export function PracticePayScreen({ payment: p }: { payment: PracticePayment }) {
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState('');
  const card = p.by === 'card';

  const play = async (move: 'pay' | 'refuse') => {
    if (busy) return;
    setBusy(true);
    const done = await api('POST', '/api/practice', { id: `in:${p.id}`, move });
    if (done.ok) return window.location.assign(p.back);
    setBusy(false);
    setProblem(done.message);
  };

  return (
    <Screen>
      <Column>
        <Pretend>Practice page. No real money moves.</Pretend>
        <p style={{ margin: '0 2px', color: color.textSoft, fontSize: rem(17) }}>{p.state === 'open' ? 'You’re paying' : 'This one’s finished'}</p>
        <Amount>{formatMoney(p.amount)}</Amount>
        <Words>{p.state === 'open' ? 'The real payment company’s page goes here. It takes the card or bank details, so we never see them.' : 'You can go back to your wallet.'}</Words>
        <Paper>
          <div>
            <dt>To</dt>
            <dd>{brand}</dd>
          </div>
          <div>
            <dt>For</dt>
            <dd>{p.name}’s campaigns</dd>
          </div>
          <div>
            <dt>With</dt>
            <dd>{card ? 'Practice card ending 4242' : 'Practice bank ending 6789'}</dd>
          </div>
        </Paper>
        <p role="alert" style={{ minHeight: '1.4em', margin: '14px 2px 0', color: color.wrongText }}>
          {problem}
        </p>
        <Buttons>
          {p.state === 'open' && (
            <>
              <Button aria-disabled={busy} onClick={() => void play('pay')}>
                Pay {shortMoney(p.amount)}
              </Button>
              <Button $tone="glass" aria-disabled={busy} onClick={() => void play('refuse')}>
                {card ? 'Act out a card that’s turned down' : 'Act out a bank that says no'}
              </Button>
            </>
          )}
          <ButtonLink href={p.back} prefetch={false} $tone={p.state === 'open' ? 'quiet' : 'primary'}>
            {p.state === 'open' ? 'Go back without paying' : 'Back to my wallet'}
          </ButtonLink>
        </Buttons>
      </Column>
    </Screen>
  );
}
