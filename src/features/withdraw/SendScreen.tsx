'use client';

import { useEffect, useState } from 'react';
import styled from 'styled-components';
import { Art } from '@/components/Art';
import { ButtonLink } from '@/components/Button';
import { Frame } from '@/components/Frame';
import { Redirect } from '@/components/Redirect';
import { Scene } from '@/components/Scene';
import { useMember } from '@/features/account/useMember';
import { accountName, arrivesIn } from '@/features/wallet/ledger';
import { paths } from '@/features/wallet/paths';
import { askToWithdraw } from '@/features/wallet/useWallet';
import { formatMoney } from '@/lib/money';
import { color, fit, rem } from '@/theme';
import { SlideToSend } from './SlideToSend';
import { useRequest } from './useRequest';

/** From the planet to the bank. */
const flight = [[150, 58], [250, -22], [340, 28], [312, 146]] as const;
const road = `M${flight[0].join(' ')} C${flight.slice(1).map((p) => p.join(' ')).join(' ')}`;

const alongFlight = (t: number, axis: 0 | 1) => {
  const [a, b, c, d] = flight;
  const u = 1 - t;
  return u ** 3 * a[axis] + 3 * u * u * t * b[axis] + 3 * u * t * t * c[axis] + t ** 3 * d[axis];
};

const Bank = styled(Art)`
  position: absolute;
  right: 8px;
  top: 144px;
`;

const Road = styled.svg`
  position: absolute;
  left: 0;
  top: 0;
  overflow: visible;
  fill: none;
  stroke-linecap: round;

  path { stroke: ${color.edge}; stroke-width: 3; stroke-dasharray: 1 10; }
  path + path { stroke: ${color.money}; stroke-width: 5; }
`;

const Heading = styled.h1`
  margin: 0 2px ${fit(6, 18)};
  color: ${color.textSoft};
  font-size: ${rem(18)};
  font-weight: 500;

  span {
    display: block;
    margin-top: -2px;
    color: ${color.moneySoft};
    font-size: clamp(${rem(52)}, 20vw, ${rem(78)});
    font-weight: 200;
    line-height: 1.1;
    letter-spacing: -0.055em;
  }
`;

const Facts = styled.dl`
  margin: 0 2px auto;
  font-size: ${rem(17)};

  div { display: flex; align-items: center; justify-content: space-between; gap: 16px; min-height: 40px; }
  dt { color: ${color.textSoft}; }
  dd { margin: 0; font-weight: 700; text-align: right; }
`;

export function SendScreen() {
  const { idChecked } = useMember();
  const { ready, sent } = useRequest();
  const [slid, setSlid] = useState(0);
  const request = sent ?? ready;
  /** The gem has reached the bank. True from the start when a sent request is opened again. */
  const [landed, setLanded] = useState(sent !== undefined);

  useEffect(() => {
    if (!sent || landed) return;
    const timer = setTimeout(() => setLanded(true), 360);
    return () => clearTimeout(timer);
  }, [sent, landed]);

  if (!request) return <Redirect to={paths.amount} />;
  if (!sent && !idChecked) return <Redirect to={paths.identity} />;

  const at = landed ? 1 : slid;
  const money = formatMoney(request.amount);
  const facts = [
    ['To', accountName(request.to)],
    ['Arrives in', arrivesIn(request.to)],
    ['Fee', formatMoney(0)],
  ] as const;

  return (
    <Frame back={sent ? paths.wallet : paths.amount} backLabel={sent ? 'Back to wallet' : undefined}>
      <Scene width={390} height={310} min={0.72}>
        <Art name="planet" alt="" width={170} preload style={{ position: 'absolute', left: 1, top: 17 }} />
        <Bank name="bank" alt="" width={156} loading="eager" />
        <Road width="390" height="310" viewBox="0 0 390 310" aria-hidden="true">
          <path d={road} />
          <path d={road} pathLength={100} style={{ strokeDasharray: `${(at * 100).toFixed(1)} 100`, opacity: at > 0.02 ? 1 : 0 }} />
        </Road>
        <Art
          name="gem"
          alt=""
          width={58}
          loading="eager"
          style={{
            position: 'absolute',
            left: 0,
            top: 0,
            transform: `translate(${(alongFlight(at, 0) - 29).toFixed(1)}px, ${(alongFlight(at, 1) - 29).toFixed(1)}px) rotate(${(at * 360).toFixed(0)}deg) scale(${(1 - at * 0.25).toFixed(2)})`,
          }}
        />
      </Scene>
      <Heading aria-live="polite">
        {landed ? 'On its way' : 'You’re sending'} <span>{money}</span>
      </Heading>
      <Facts>
        {facts.map(([name, value]) => (
          <div key={name}>
            <dt>{name}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </Facts>
      {sent && landed ? (
        <ButtonLink href={paths.track(sent.id)}>Follow my money</ButtonLink>
      ) : (
        <SlideToSend label={`Send ${money} to ${accountName(request.to)}`} at={slid} onMove={setSlid} onSend={() => askToWithdraw(request)} />
      )}
    </Frame>
  );
}
