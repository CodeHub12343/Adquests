'use client';

import styled from 'styled-components';
import { ButtonLink } from '@/components/Button';
import { Column, Screen } from '@/components/Screen';
import { Title } from '@/components/Title';
import { Robot } from '@/features/robot/Robot';
import { color, rem } from '@/theme';

const Middle = styled.div`
  display: flex;
  flex: 1;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 14px;
  text-align: center;

  p { max-width: 300px; color: ${color.textSoft}; font-size: ${rem(18)}; line-height: 1.4; }
`;

/** For an ad that has ended, run out, or was never for this person. */
export function AdGone() {
  return (
    <Screen>
      <Column>
        <Middle>
          <Robot mood="idle" width={190} preload />
          <Title $size={36}>
            That ad <b>isn’t here</b>
          </Title>
          <p>You’ve done it already, or it’s finished. Anything you earned is in your wallet.</p>
        </Middle>
        <ButtonLink href="/app/explore">See what’s open</ButtonLink>
      </Column>
    </Screen>
  );
}
