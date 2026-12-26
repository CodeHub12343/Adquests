'use client';

import type { ReactNode } from 'react';
import styled from 'styled-components';
import { color, rem } from '@/theme';
import { SiteFooter, type Invitation } from './SiteFooter';
import { SiteHeader } from './SiteHeader';

const Page = styled.div`
  container: site / inline-size;
  position: relative;
  min-height: 100vh;
  overflow: clip;
  background: ${color.ground};
  font-size: ${rem(18)};
  line-height: 1.5;
`;

type Props = {
  /** The big ending, above the footer links. */
  invite: Invitation;
  children: ReactNode;
};

export function SitePage({ invite, children }: Props) {
  return (
    <Page>
      <SiteHeader />
      <main>{children}</main>
      <SiteFooter {...invite} />
    </Page>
  );
}

/** The same page with a short ending of its own, for joining and signing in. */
export function BarePage({ footer, children }: { footer: ReactNode; children: ReactNode }) {
  return (
    <Page>
      <SiteHeader />
      <main>{children}</main>
      {footer}
    </Page>
  );
}
