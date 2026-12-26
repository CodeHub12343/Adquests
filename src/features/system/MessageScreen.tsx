'use client';

import styled from 'styled-components';
import { Button, ButtonLink } from '@/components/Button';
import { Logo } from '@/components/Logo';
import { Column, Screen, TopBar } from '@/components/Screen';
import { Stars } from '@/components/Stars';
import { Robot } from '@/features/robot/Robot';
import { color, fit, rem } from '@/theme';

const Helper = styled(Robot)`
  align-self: center;
  margin-top: auto;
`;

const Title = styled.h1`
  margin: ${fit(12, 24)} 0 10px;
  font-size: ${rem(34)};
  font-weight: 800;
  font-style: italic;
  line-height: 1.1;
  text-align: center;
`;

const Text = styled.p`
  margin: 0 12px auto;
  color: ${color.textSoft};
  font-size: ${rem(17)};
  line-height: 1.4;
  text-align: center;
  text-wrap: balance;
`;

const Actions = styled.div`
  display: grid;
  gap: 10px;
  margin-top: 24px;
`;

const stars = [[40, 140, 1.4], [340, 110, 1.6], [300, 210, 1], [60, 420, 1.2], [350, 470, 1.1]] as const;

type Props = {
  title: string;
  text: string;
  onRetry?: () => void;
  /** Somewhere more useful to go than Home. */
  link?: { href: string; label: string };
};

export function MessageScreen({ title, text, onRetry, link }: Props) {
  return (
    <Screen>
      <Stars at={stars} />
      <Column>
        <TopBar>
          <Logo />
        </TopBar>
        <Helper mood={onRetry ? 'sad' : 'thinking'} width={250} preload />
        <Title>{title}</Title>
        <Text>{text}</Text>
        <Actions>
          {onRetry && <Button onClick={onRetry}>Try again</Button>}
          {link && <ButtonLink href={link.href}>{link.label}</ButtonLink>}
          <ButtonLink href="/app/dashboard" $tone={onRetry || link ? 'glass' : 'primary'}>
            Back to Home
          </ButtonLink>
        </Actions>
      </Column>
    </Screen>
  );
}
