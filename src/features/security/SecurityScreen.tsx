'use client';

import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useEffect, useState } from 'react';
import styled from 'styled-components';
import { Art } from '@/components/Art';
import { Button } from '@/components/Button';
import { Frame } from '@/components/Frame';
import { Sheet } from '@/components/Sheet';
import { Switch } from '@/components/Switch';
import { Title } from '@/components/Title';
import { accountPaths } from '@/features/profile/paths';
import { useWallet } from '@/features/wallet/useWallet';
import { whenSaid } from '@/lib/dates';
import { formatMoney } from '@/lib/money';
import { color, fit, layer, motion, rem } from '@/theme';
import { answerFor, setSecurity, signOutElsewhere, signOutOf, useSecurity, type Device } from './useSecurity';

const Lock = styled(Art)`
  position: absolute;
  right: -12px;
  top: 12px;
  pointer-events: none;
  transform-origin: 50% 8%;
  animation: ${motion.swing} 5s ease-in-out infinite;
`;

const Heading = styled(Title)`
  min-height: ${fit(100, 143)};
  margin: ${fit(4, 22)} 2px 0;

  b { display: block; }
`;

const Setting = styled.span`
  display: block;
  color: ${color.textDim};
  font-size: ${rem(15)};
  line-height: 1.3;

  b { display: block; margin-bottom: 2px; color: ${color.white}; font-size: ${rem(18)}; }
`;

const Password = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 14px;
  min-height: 70px;

  a { flex: none; display: flex; align-items: center; min-height: 44px; padding: 0 16px; border-radius: 22px; background: ${layer.fill}; box-shadow: inset 0 0 0 1.5px ${layer.line}; font-size: ${rem(15)}; font-weight: 700; }
`;

const Devices = styled.section`
  margin: ${fit(10, 24)} 2px ${fit(8, 20)};

  h2 { margin-bottom: ${fit(0, 6)}; font-size: ${rem(17)}; font-weight: 700; }
  li { display: flex; align-items: center; gap: 14px; min-height: ${fit(58, 66)}; }
  li > span:nth-child(2) { flex: 1; color: ${color.textDim}; font-size: ${rem(15)}; line-height: 1.3; }
  strong { display: block; color: ${color.white}; font-size: ${rem(18)}; }
  button { flex: none; min-height: 44px; padding: 0 16px; border-radius: 22px; background: ${layer.fill}; box-shadow: inset 0 0 0 1.5px ${layer.line}; font-size: ${rem(15)}; font-weight: 700; }
`;

const Shape = styled.span<{ $kind: Device['kind']; $here?: boolean }>`
  flex: none;
  width: ${({ $kind }) => ($kind === 'phone' ? 26 : 44)}px;
  height: ${({ $kind }) => ($kind === 'phone' ? 44 : 30)}px;
  margin: 0 ${({ $kind }) => ($kind === 'phone' ? 9 : 0)}px;
  border: 3px solid ${color.edge};
  border-radius: 7px;
  background: ${({ $here }) => ($here ? color.money : 'none')};
  transform: perspective(200px) rotateY(-24deg);
`;

const Ask = styled.div`
  text-align: center;

  h2 { font-size: ${rem(30)}; line-height: 1.15; }
  p { margin: 10px 0 24px; color: ${color.textSoft}; font-size: ${rem(17)}; line-height: 1.45; text-wrap: balance; }
  > div { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }
`;

const warn = color.careful;
const small = () => /Android|iPhone|iPad|Mobile/i.test(navigator.userAgent);

type Told = { said: 'mine' | 'stranger'; kind: Device['kind'] };

export function SecurityScreen() {
  const { faceCheck, tellMe, others } = useSecurity();
  const choices = { faceCheck, tellMe };
  const { balance } = useWallet();
  const [now] = useState(() => new Date());
  const asked = useSearchParams().get('check');
  const [checking, setChecking] = useState<string | null>(asked);
  const [told, setTold] = useState<Told | null>(null);
  const device = others.find((d) => d.id === checking && d.unknown);

  // Once it's been dealt with, going back and forth mustn't ask again.
  useEffect(() => {
    if (asked) window.history.replaceState(null, '', accountPaths.security);
  }, [asked]);

  const answer = (mine: boolean) => {
    if (!device) return;
    answerFor(device.id, mine);
    setTold({ said: mine ? 'mine' : 'stranger', kind: device.kind });
  };
  const close = () => {
    setChecking(null);
    setTold(null);
  };

  const here = small() ? 'phone' : 'laptop';

  return (
    <Frame back={accountPaths.profile} backLabel="Back to profile" top={<Lock name="lock" alt="" width={186} preload style={{ width: fit(120, 186), height: 'auto' }} />}>
      <Heading>
        Only you <b>get in</b>
      </Heading>
      <div style={{ margin: '0 2px' }}>
        <Switch height={70} on={faceCheck} onChange={(on) => setSecurity(choices, { faceCheck: on })}>
          <Setting>
            <b>Face check for withdrawals</b>
            So only you can move money
          </Setting>
        </Switch>
        <Switch height={70} on={tellMe} onChange={(on) => setSecurity(choices, { tellMe: on })}>
          <Setting>
            <b>Tell me about new sign-ins</b>
            On every screen you’re signed in on
          </Setting>
        </Switch>
        <Password>
          <Setting>
            <b>Password</b>
            Changing it signs out everyone else
          </Setting>
          <Link href="/change-password" aria-label="Change your password">
            Change
          </Link>
        </Password>
      </div>
      <Devices>
        <h2>Signed in on</h2>
        <ul>
          <li>
            <Shape $kind={here} $here aria-hidden="true" />
            <span style={{ color: color.moneySoft }}>
              <strong>{here === 'phone' ? 'This phone' : 'This computer'}</strong>
              Here, now
            </span>
          </li>
          {others.map((d) => (
            <li key={d.id}>
              <Shape $kind={d.kind} aria-hidden="true" />
              <span style={{ color: d.unknown ? warn : undefined }}>
                <strong>{d.name}</strong>
                {[d.place, d.unknown ? whenSaid(new Date(d.at), now) : `last used ${whenSaid(new Date(d.at), now).split(' at ')[0]}`].filter(Boolean).join(', ')}
              </span>
              <button type="button" aria-label={`${d.unknown ? 'Check' : 'Sign out of'} ${d.name}${d.place ? ` in ${d.place}` : ''}`} onClick={() => (d.unknown ? setChecking(d.id) : signOutOf(d.id))}>
                {d.unknown ? 'Check it' : 'Sign out'}
              </button>
            </li>
          ))}
        </ul>
      </Devices>
      <Button $tone={others.length ? 'glass' : 'quiet'} $height={56} $size={17} style={{ marginTop: 'auto' }} aria-disabled={!others.length} onClick={signOutElsewhere}>
        {others.length ? 'Sign out everywhere else' : `Only this ${here === 'phone' ? 'phone' : 'computer'} is signed in`}
      </Button>
      <Sheet open={device !== undefined || told !== null} onClose={close} label="Was this you?" art={told ? (told.said === 'mine' ? 'smile' : 'shield') : 'lock'} tone={told ? undefined : 'warning'}>
        <Ask aria-live="polite">
          {told ? (
            <>
              <h2>{told.said === 'mine' ? 'Good, thanks' : 'They’re locked out'}</h2>
              <p>{told.said === 'mine' ? `I’ll remember that ${told.kind}.` : `We signed that ${told.kind} out. Your ${formatMoney(balance)} is safe, and withdrawals need your face.`}</p>
              <Button $tone="white" $size={18} onClick={close}>
                Done
              </Button>
            </>
          ) : (
            device && (
              <>
                <h2>Was this you?</h2>
                <p>
                  {device.place ? `A ${device.kind} in ${device.place}` : `“${device.name}”`} signed in to your account {whenSaid(new Date(device.at), now)}.
                </p>
                <div>
                  <Button $tone="white" $size={18} onClick={() => answer(false)}>
                    Not me
                  </Button>
                  <Button $tone="white" $size={18} onClick={() => answer(true)}>
                    It was me
                  </Button>
                </div>
              </>
            )
          )}
        </Ask>
      </Sheet>
    </Frame>
  );
}
