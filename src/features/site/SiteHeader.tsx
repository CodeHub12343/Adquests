'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import styled from 'styled-components';
import { Logo } from '@/components/Logo';
import { brand } from '@/lib/brand';
import { color, rem } from '@/theme';
import { mainLinks } from './links';
import { Inside } from './parts';
import { SideMenu } from './SideMenu';
import { narrow } from './size';

const Bar = styled(Inside)`
  z-index: 5;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 24px;
  min-height: 88px;
`;

const Home = styled(Link)`
  display: flex;
  align-items: center;
  min-height: 48px;
`;

const Wide = styled.nav`
  display: flex;
  flex: 1;
  align-items: center;
  justify-content: center;
  gap: clamp(16px, 2.4cqw, 34px);

  ${narrow} { display: none; }
`;

const Side = styled.div`
  display: flex;
  align-items: center;
  gap: 24px;

  ${narrow} { display: none; }
`;

const Plain = styled(Link)`
  display: flex;
  align-items: center;
  min-height: 48px;
  color: ${color.textSoft};
  font-size: ${rem(17)};
  font-weight: 600;
  white-space: nowrap;

  &:hover { color: ${color.white}; }
  &[aria-current='page'] {
    box-shadow: inset 0 -3px 0 ${color.money};
    color: ${color.white};
  }
`;

const Join = styled(Link)`
  display: flex;
  align-items: center;
  min-height: 48px;
  padding: 0 26px;
  border-radius: 24px;
  background: ${color.white};
  color: ${color.ink};
  font-size: ${rem(17)};
  font-weight: 700;
  white-space: nowrap;
`;

export function SiteHeader() {
  const path = usePathname();

  const current = (href: string) => (href === path ? 'page' : undefined);

  return (
    <Bar as="header">
      <Home href="/" aria-label={`${brand} home`}>
        <Logo size={25} />
      </Home>
      <Wide aria-label="Main">
        {mainLinks.map((l) => (
          <Plain key={l.href} href={l.href} aria-current={current(l.href)}>
            {l.name}
          </Plain>
        ))}
      </Wide>
      <Side>
        <Plain href="/sign-in" aria-current={current('/sign-in')}>
          Sign in
        </Plain>
        <Join href="/join">Join free</Join>
      </Side>
      <SideMenu current={current} />
    </Bar>
  );
}
