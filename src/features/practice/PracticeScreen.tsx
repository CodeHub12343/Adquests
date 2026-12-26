'use client';

import { useCallback, useState } from 'react';
import styled from 'styled-components';
import { ButtonLink } from '@/components/Button';
import { Column, Screen } from '@/components/Screen';
import { Title } from '@/components/Title';
import { api } from '@/lib/api';
import { whenSaid } from '@/lib/dates';
import { formatMoney } from '@/lib/money';
import { useOnReturn } from '@/lib/useOnReturn';
import type { PracticeItem, PracticeMove } from '@/server/pay/practice';
import { color, layer, rem } from '@/theme';
import { Pretend, Words } from './parts';

const Item = styled.li`
  padding: 18px 2px;
  border-top: 1.5px solid ${layer.line};

  > div:first-child { display: flex; align-items: baseline; justify-content: space-between; gap: 14px; font-size: ${rem(18)}; font-weight: 700; }
  > p { margin: 3px 0 0; color: ${color.textDim}; font-size: ${rem(16)}; line-height: 1.35; }
`;

const Moves = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-top: 12px;

  button { min-height: 44px; padding: 0 16px; border-radius: 14px; background: ${layer.fill}; font-size: ${rem(16)}; font-weight: 600; }
  button:hover { background: ${layer.chosen}; }
`;

const whatItIs = { in: 'paid in', back: 'getting money back', out: 'taking money out', undo: 'sent back to us', question: 'a bank’s question' };
const stateWords: Record<string, string> = { paid: 'Done', done: 'Done', coming: 'On its way', failed: 'Failed', open: 'Waiting for an answer', won: 'The business won', lost: 'The business lost' };

const movesFor = (x: PracticeItem): [PracticeMove, string][] => {
  if (x.kind === 'question') return x.state === 'open' ? [['win', 'The payment was real'], ['lose', 'It wasn’t them']] : [];
  if (x.state === 'coming') return [['finish', 'Make it arrive now'], ['fail', 'Make it fail']];
  return x.kind === 'in' && x.state === 'paid' ? [['question', 'Have their bank question it']] : [];
};

/** SAMPLE: plays the payment company's part, to see what the app does when a bank says no. */
export function PracticeScreen({ first }: { first: PracticeItem[] }) {
  const [items, setItems] = useState(first);
  const [busy, setBusy] = useState(false);
  const [said, setSaid] = useState('');

  const look = useCallback(async () => {
    const got = await api<{ items: PracticeItem[] }>('GET', '/api/practice');
    if (got.ok) setItems(got.data.items);
  }, []);
  useOnReturn(() => void look());

  const play = async (x: PracticeItem, move: PracticeMove, name: string) => {
    if (busy) return;
    setBusy(true);
    const done = await api<{ items: PracticeItem[] }>('POST', '/api/practice', { id: x.id, move });
    setBusy(false);
    if (done.ok) setItems(done.data.items);
    else void look();
    setSaid(done.ok ? `${name}: done, for ${x.name}’s ${formatMoney(x.amount)}.` : done.message);
  };

  return (
    <Screen>
      <Column>
        <Pretend>Practice company. No real money moves.</Pretend>
        <Title $size={38}>
          Be the <b>payment company</b>
        </Title>
        <Words>Everything here is made up. Choose what happens to a payment, then look at the wallet or the admin center to see how the app takes it.</Words>
        <p role="status" style={{ minHeight: '1.4em', margin: '0 2px 14px', fontWeight: 600 }}>
          {said}
        </p>
        <ul>
          {items.map((x) => (
            <Item key={x.id}>
              <div>
                <span>{x.name}</span>
                <span>{formatMoney(x.amount)}</span>
              </div>
              <p>
                {whatItIs[x.kind].replace(/^./, (c) => c.toUpperCase())}
                {x.kind !== 'question' && ` by ${x.by}`}. {stateWords[x.state] ?? x.state}. {whenSaid(new Date(x.at), new Date()).replace(/^./, (c) => c.toUpperCase())}
              </p>
              {movesFor(x).length > 0 && (
                <Moves>
                  {movesFor(x).map(([move, name]) => (
                    <button key={move} type="button" aria-disabled={busy} onClick={() => void play(x, move, name)}>
                      {name}
                    </button>
                  ))}
                </Moves>
              )}
            </Item>
          ))}
        </ul>
        {!items.length && <Words>Nothing yet. Add money as a business, or take some out as Ella.</Words>}
        <ButtonLink href="/samples" $tone="glass" style={{ marginTop: 24 }}>
          Back to the sample accounts
        </ButtonLink>
      </Column>
    </Screen>
  );
}
