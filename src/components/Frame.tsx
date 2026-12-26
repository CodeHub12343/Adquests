'use client';

import type { ReactNode } from 'react';
import { BackLink } from './BackLink';
import { Column, Screen, TopBar } from './Screen';

export type FrameProps = {
  fill?: string;
  back: string;
  backLabel?: string;
  side?: number;
  bottom?: number;
  /** Sits beside the back arrow. */
  top?: ReactNode;
  children: ReactNode;
};

/** A screen with a back arrow. */
export function Frame({ fill, back, backLabel, side = 22, bottom = 34, top, children }: FrameProps) {
  return (
    <Screen $fill={fill}>
      <Column $side={side} $top={46} $bottom={bottom}>
        <TopBar>
          <BackLink href={back} label={backLabel} />
          {top}
        </TopBar>
        {children}
      </Column>
    </Screen>
  );
}
