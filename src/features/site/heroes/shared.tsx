'use client';

import Link from 'next/link';
import styled, { css } from 'styled-components';
import { Logo } from '@/components/Logo';
import { Robot } from '@/features/robot/Robot';
import { brand } from '@/lib/brand';
import { shortMoney } from '@/lib/money';
import { rem } from '@/theme';
import type { useWatching } from '../useWatching';

export type Show = ReturnType<typeof useWatching>;

/** One phone screen. Everything inside is measured against its width (cqw) and height (cqh). */
export const Screen = styled.section<{ $fill: string; $ink: string }>`
  container: hero / size;
  position: relative;
  height: 100%;
  overflow: clip;
  background: ${({ $fill }) => $fill};
  color: ${({ $ink }) => $ink};
  transition: background-color 0.5s;
`;

const Row = styled.div`
  position: absolute;
  z-index: 6;
  inset: 0 22px auto;
  display: flex;
  align-items: center;
  justify-content: space-between;
  height: 60px;

  a { display: flex; align-items: center; min-height: 48px; font-size: ${rem(16)}; font-weight: 700; }
  /* The logo in one colour, whatever is behind it. */
  a:first-child span span { color: inherit; }
`;

export function Top() {
  return (
    <Row>
      <Link href="/" aria-label={`${brand} home`}>
        <Logo size={22} />
      </Link>
      <Link href="/sign-in">Sign in</Link>
    </Row>
  );
}

export function Live({ show, up, className }: { show: Show; up?: boolean; className?: string }) {
  return (
    <div className={className} data-up={up || undefined}>
      <Robot framing="phone" width={900} screen={show.screen} onPhone={show.another} facing={0.12} label="The robot, watching an ad on its phone. Press it to play" preload style={{ width: '100%' }} />
    </div>
  );
}

export const join = css`
  display: flex;
  align-items: center;
  justify-content: center;
  min-height: 58px;
  font-size: ${rem(19)};
  transition: transform 0.15s;

  &:active { transform: scale(0.97); }
`;

/** "50¢", "$2.50" or "$6". */
export const tag = (cents: number) => (cents > 0 && cents < 100 ? `${cents}¢` : shortMoney(cents));

