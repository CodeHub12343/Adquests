'use client';

import { useState } from 'react';
import styled from 'styled-components';
import { Button } from '@/components/Button';
import { Choices } from '@/components/Choices';
import { Sheet } from '@/components/Sheet';
import { report, useReported } from '@/features/support/useSupport';
import { formatMoney } from '@/lib/money';
import { color, rem } from '@/theme';
import { statusOf, type Receipt } from './receipts';

/** Money that's still being checked. */
export const waitingColor = color.careful;

const Top = styled.div<{ $waiting: boolean }>`
  color: ${color.textSoft};
  font-size: ${rem(16)};
  text-align: center;

  h2 { color: ${color.white}; font-size: ${rem(19)}; font-weight: 700; }
  b {
    display: block;
    color: ${({ $waiting }) => ($waiting ? waitingColor : color.moneySoft)};
    font-size: ${rem(62)};
    font-weight: 200;
    line-height: 1.1;
    letter-spacing: -0.05em;
  }
`;

const Lines = styled.ul`
  margin: 14px 0 6px;
  font-size: ${rem(17)};

  li { display: flex; align-items: center; justify-content: space-between; gap: 12px; min-height: 38px; }
  li[data-skipped] { color: ${color.textFaint}; }
  b { font-weight: 600; }
`;

const Reference = styled.p`
  display: flex;
  justify-content: space-between;
  margin-bottom: 18px;
  padding-top: 12px;
  border-top: 1px solid rgba(255, 255, 255, 0.22);
  color: ${color.textSoft};
  font-size: ${rem(15)};
  font-variant-numeric: tabular-nums;
`;

const Question = styled.h2`
  margin-bottom: 14px;
  font-size: ${rem(26)};
  font-weight: 700;
  line-height: 1.2;
  text-align: center;

  &:focus { outline: none; }
`;

const Note = styled.p`
  margin: 12px 0 16px;
  color: ${color.textSoft};
  font-size: ${rem(15)};
  line-height: 1.4;
  text-align: center;
  text-wrap: balance;

  span { white-space: nowrap; }
`;

const reasons = ['The amount is too low', 'I got the answer right', 'It’s taking too long', 'Something else'].map((label) => ({ value: label, label }));

type Step = 'receipt' | 'problem' | 'sent';

function Contents({ receipt, onClose }: { receipt: Receipt; onClose: () => void }) {
  const [step, setStep] = useState<Step>('receipt');
  const [why, setWhy] = useState<string | null>(null);
  const reported = useReported(receipt.ref);
  /** Moves the screen reader to the new question when the sheet changes. */
  const focus = (heading: HTMLHeadingElement | null) => heading?.focus();

  if (step === 'problem') {
    return (
      <>
        <Question ref={focus} tabIndex={-1}>
          What’s wrong with it?
        </Question>
        <Choices label="What’s wrong with it?" options={reasons} value={why} onChange={setWhy} />
        <Note>A person checks every report. The money in your wallet stays put meanwhile.</Note>
        <Button
          $tone={why ? 'white' : 'waiting'}
          $height={54}
          $size={17}
          aria-disabled={!why}
          onClick={() => {
            if (!why) return;
            void report(receipt.ref, why).then((sent) => sent && setStep('sent'));
          }}
        >
          Send to a person
        </Button>
        <Button $tone="quiet" $height={46} $size={16} onClick={() => setStep('receipt')}>
          Back to the receipt
        </Button>
      </>
    );
  }

  if (step === 'sent') {
    return (
      <>
        <Question ref={focus} tabIndex={-1}>
          Got it, thank you
        </Question>
        <Note style={{ fontSize: rem(17), marginBottom: 22 }}>
          A person will look at <span>{receipt.ref}</span> and reply in Help.
        </Note>
        <Button $tone="white" $height={54} $size={17} onClick={onClose}>
          Done
        </Button>
      </>
    );
  }

  return (
    <>
      <Top $waiting={receipt.checking}>
        <h2>{receipt.name}</h2>
        <b>{formatMoney(receipt.amount)}</b>
        {statusOf(receipt)}
      </Top>
      <Lines>
        {receipt.lines.map(({ text, amount }) => (
          <li key={text} data-skipped={amount === null || undefined}>
            {amount === null ? `${text}, skipped` : text} <b>{formatMoney(amount ?? 0)}</b>
          </li>
        ))}
      </Lines>
      <Reference>
        <span>Reference</span> <span>{receipt.ref}</span>
      </Reference>
      <Button $tone="white" $height={54} $size={17} onClick={onClose}>
        Done
      </Button>
      {reported ? (
        <Note style={{ marginBottom: 4 }}>A person is looking at this one.</Note>
      ) : (
        <Button $tone="quiet" $height={46} $size={16} onClick={() => setStep('problem')}>
          This looks wrong
        </Button>
      )}
    </>
  );
}

export function ReceiptSheet({ receipt, onClose }: { receipt: Receipt | null; onClose: () => void }) {
  return (
    <Sheet open={receipt !== null} onClose={onClose} label={receipt ? `${receipt.name} receipt` : 'Receipt'} art={receipt?.art ?? 'gem'}>
      {receipt && <Contents receipt={receipt} onClose={onClose} />}
    </Sheet>
  );
}
