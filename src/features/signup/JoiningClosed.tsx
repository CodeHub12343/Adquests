'use client';

import { ButtonLink } from '@/components/Button';
import { Frame } from '@/components/Frame';
import { Title } from '@/components/Title';
import { Robot } from '@/features/robot/Robot';
import styled from 'styled-components';
import { color, fit, rem } from '@/theme';

const Middle = styled.div`
  display: flex;
  flex-direction: column;
  align-items: center;
  margin: auto 0;
  text-align: center;

  p { margin: 14px 0 0; color: ${color.textSoft}; font-size: ${rem(18)}; line-height: 1.45; text-wrap: balance; }
`;

/** Shown in place of sign-up while staff have new sign-ups switched off. */
export const JoiningClosed = () => (
  <Frame back="/welcome">
    <Middle>
      <Robot mood="asleep" width={240} preload style={{ width: fit(150, 240) }} />
      <Title>
        We’re <b>full for now</b>
      </Title>
      <p>Nobody new can join today. Please try again soon. If you already have an account, it works as usual.</p>
    </Middle>
    <ButtonLink href="/login">Sign in</ButtonLink>
  </Frame>
);
