'use client';

import styled from 'styled-components';
import { Art } from '@/components/Art';
import { Button, ButtonLink } from '@/components/Button';
import { useStanding } from '@/features/account/money';
import { report, useReported } from '@/features/support/useSupport';
import { color, rem } from '@/theme';
import { paths } from './paths';

const Box = styled.section`
  display: grid;
  grid-template-columns: 56px minmax(0, 1fr);
  gap: 4px 14px;
  margin: 10px -6px 18px;
  padding: 16px;
  border-radius: 28px;
  background: ${color.raised};

  h2 { font-size: ${rem(19)}; font-weight: 800; line-height: 1.2; }
  p { margin-top: 4px; color: ${color.textSoft}; font-size: ${rem(16)}; line-height: 1.4; }
  > a, > button { grid-column: 1 / -1; margin-top: 10px; }
  :root[data-contrast] & { box-shadow: inset 0 0 0 1.5px #fff; }
`;

/** Shown while one of our staff has stopped someone's payouts. It says why, and how to have someone else look. */
export function HoldNote() {
  const { hold, pay } = useStanding();
  const asked = useReported(hold?.about ?? '');
  if (!hold) return null;
  const paused = hold.kind === 'paused';

  return (
    <Box aria-label={paused ? 'Your payouts are paused' : 'We need your ID'}>
      <Art name={paused ? 'shield' : 'lock'} alt="" width={56} loading="eager" />
      <div>
        <h2>{paused ? 'Your payouts are paused' : 'Please show us your ID'}</h2>
        <p>{hold.why}</p>
        <p role="status">{!paused ? 'Payouts wait until that’s done. Your money’s safe.' : asked ? 'Someone else is looking. We’ll answer in Help.' : 'Your money’s safe, and you can keep earning.'}</p>
      </div>
      {!paused ? (
        <ButtonLink href={pay === 'here' ? paths.identity : paths.bank} $height={54} $size={17}>
          Show my ID
        </ButtonLink>
      ) : asked ? null : (
        <Button $tone="white" $height={54} $size={17} onClick={() => void report(hold.about, 'I think this is a mistake. Can someone else look at my account?')}>
          Ask someone else to look
        </Button>
      )}
    </Box>
  );
}
