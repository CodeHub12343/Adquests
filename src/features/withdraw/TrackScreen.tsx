'use client';

import { useState } from 'react';
import styled from 'styled-components';
import { Art } from '@/components/Art';
import { Button, ButtonLink } from '@/components/Button';
import { Frame } from '@/components/Frame';
import { Redirect } from '@/components/Redirect';
import { Scene, sceneText } from '@/components/Scene';
import { Title } from '@/components/Title';
import { report, useReported } from '@/features/support/useSupport';
import { arrivalWindow, type Withdrawal } from '@/features/wallet/ledger';
import { paths } from '@/features/wallet/paths';
import { refFor } from '@/features/wallet/receipts';
import { useWallet } from '@/features/wallet/useWallet';
import { dayAndTime, weekday } from '@/lib/dates';
import { formatMoney } from '@/lib/money';
import { color, fit, motion, rem } from '@/theme';

const road = 'M300 22 C300 74 82 56 82 110 S300 144 300 198 S250 286 196 304';

/** The four stops, and how far along the road each one is. */
const stops = [
  { x: 300, y: 22, along: 0, side: 'right' },
  { x: 82, y: 110, along: 37.9, side: 'left' },
  { x: 300, y: 198, along: 75.8, side: 'right' },
  { x: 196, y: 304, along: 100, side: 'end' },
] as const;

/** Where the gem waits between the last two stops, and just short of the end. */
const waiting = 84;
const landed = 93;

const Heading = styled(Title)`
  margin: ${fit(0, 8)} 2px 0;

  b { display: block; }
`;

const Sub = styled.p`
  margin: 10px 18px ${fit(8, 22)} 2px;
  color: ${color.textSoft};
  font-size: ${rem(17)};
  line-height: 1.4;
`;

const Map = styled.div<{ $bad: boolean }>`
  --line: ${({ $bad }) => ($bad ? color.wrong : color.money)};
  margin: auto -22px;
`;

const Road = styled.svg`
  position: absolute;
  left: 0;
  top: 0;
  overflow: visible;
  fill: none;
  stroke-linecap: round;

  path { stroke: ${color.edge}; stroke-width: 4; stroke-dasharray: 1 11; }
  path + path { stroke: var(--line); stroke-width: 6; transition: stroke-dasharray 1.2s ease-in-out; }
`;

const Stops = styled.ol`
  li > i {
    position: absolute;
    width: 24px;
    height: 24px;
    margin: -12px;
    border: 3px solid ${color.edge};
    border-radius: 50%;
    background: ${color.deep};
  }
  li[data-done] > i { border-width: 0; background: ${color.money}; }
  li[data-bad] > i { background: ${color.wrong}; }

  li > div { position: absolute; width: 206px; color: ${color.textSoft}; font-size: ${sceneText(15)}; line-height: 1.25; }
  b { display: block; margin-bottom: 2px; color: ${color.textDim}; font-size: ${sceneText(20, 16)}; font-weight: 700; line-height: 1.2; }
  li[data-done] b { color: ${color.white}; }
  li[data-bad] b { color: ${color.wrongText}; }
`;

const Traveller = styled.div<{ $bad: boolean }>`
  position: absolute;
  left: 0;
  top: 0;
  offset-path: path('${road}');
  offset-rotate: 0deg;
  transition: offset-distance 1.2s ease-in-out;

  img {
    display: block;
    filter: ${({ $bad }) => ($bad ? 'grayscale(0.9) brightness(1.2)' : 'none')};
    animation: ${motion.bob} 3.5s ease-in-out infinite;
  }
`;

const Bank = styled(Art)`
  position: absolute;
  left: 14px;
  top: 310px;
`;

const Foot = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  min-height: 58px;
  margin: 0 2px;
  font-size: ${rem(16)};
  font-weight: 700;

  small { display: block; color: ${color.textDim}; font-size: ${rem(14)}; font-weight: 500; }
`;

function describe(w: Withdrawal, now: Date) {
  const when = (at: string | undefined, otherwise: string) => (at ? dayAndTime(new Date(at), now) : otherwise);
  const card = w.to.kind === 'card';
  const { from, by } = arrivalWindow(new Date(w.askedAt));
  const money = formatMoney(w.amount);
  const last = w.returnedAt
    ? { name: 'Your bank said no', at: w.returnedAt, text: when(w.returnedAt, '') }
    : { name: card ? 'On your card' : 'In your bank', at: w.arrivedAt, text: when(w.arrivedAt, w.held ? 'Once it’s been sent' : card ? 'Usually within minutes' : `${weekday(from)} to ${weekday(by)}`) };

  return {
    title: w.returnedAt ? (['Your money', 'came back'] as const) : w.arrivedAt ? ([`${money} is`, card ? 'on your card' : 'in your bank'] as const) : ([`${money} is`, w.held ? 'being checked' : 'on its way'] as const),
    sub: w.returnedAt
      ? `Nothing is lost. All ${money} is in your wallet again. ${w.why ?? 'The account number didn’t match.'}`
      : w.arrivedAt
        ? 'It landed. Enjoy it, you earned it.'
        : w.held
          ? 'A person on our team is checking this one before it goes. It’s still yours, and it can’t get lost.'
        : 'I’ll message you the moment it lands.',
    steps: [
      { name: 'You asked for it', at: w.askedAt, text: when(w.askedAt, '') },
      { name: 'We checked it', at: w.checkedAt, text: when(w.checkedAt, 'Doing this now') },
      { name: 'We sent it', at: w.sentAt, text: when(w.sentAt, w.held ? 'After a person’s looked at it' : 'Next') },
      last,
    ],
    along: w.returnedAt || w.arrivedAt ? { line: 100, gem: landed } : w.sentAt ? { line: waiting, gem: waiting } : w.checkedAt ? { line: stops[1].along, gem: stops[1].along } : { line: 0, gem: stops[0].along },
  };
}

export function TrackScreen({ id }: { id: string }) {
  const { wallet } = useWallet();
  const withdrawal = wallet.withdrawals.find((w) => w.id === id);
  const ref = refFor(id, 'PMN-W');
  const asked = useReported(ref);
  const [now] = useState(() => new Date());

  if (!withdrawal) return <Redirect to={paths.activity} />;

  const bad = withdrawal.returnedAt !== undefined;
  const { title, sub, steps, along } = describe(withdrawal, now);

  return (
    <Frame
      back={paths.wallet}
      backLabel="Back to wallet"
    >
      <div aria-live="polite">
        <Heading $size={36}>
          {title[0]} <b>{title[1]}</b>
        </Heading>
        <Sub>{sub}</Sub>
      </div>
      <Map $bad={bad}>
        <Scene width={390} height={436} min={0.7}>
          <Road width="390" height="436" viewBox="0 0 390 436" aria-hidden="true">
            <path d={road} />
            <path d={road} pathLength={100} style={{ strokeDasharray: `${along.line} 100` }} />
          </Road>
          <Stops>
            {steps.map((step, i) => {
              const stop = stops[i]!;
              return (
                <li key={step.name} data-done={step.at !== undefined || undefined} data-bad={(bad && i === 3) || undefined}>
                  <i style={{ left: stop.x, top: stop.y }} />
                  <div
                    style={
                      stop.side === 'end'
                        ? { left: 168, top: stop.y + 38 }
                        : stop.side === 'right'
                          ? { right: 390 - stop.x + 28, top: stop.y - 30, textAlign: 'right' }
                          : { left: stop.x + 30, top: stop.y - 28 }
                    }
                  >
                    <b>{step.name}</b>
                    {step.text}
                  </div>
                </li>
              );
            })}
          </Stops>
          <Bank name="bank" alt="" width={138} loading="eager" />
          <Traveller $bad={bad} style={{ offsetDistance: `${along.gem}%` }}>
            <Art name="gem" alt="" width={52} loading="eager" />
          </Traveller>
        </Scene>
      </Map>
      {bad ? (
        <ButtonLink href={paths.bank}>Check my bank details</ButtonLink>
      ) : (
        <Foot>
          <span>
            <small>Reference</small> {ref}
          </span>
          <Button $tone="glass" $wide={false} $height={50} $size={16} aria-disabled={asked} onClick={() => void (asked || report(ref, 'Can a person look at this withdrawal?'))}>
            {asked ? 'A person will reply' : 'Ask a person'}
          </Button>
        </Foot>
      )}
    </Frame>
  );
}
