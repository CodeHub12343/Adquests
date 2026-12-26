import Link from 'next/link';
import styled from 'styled-components';
import type { ArtName } from '@/components/Art';
import { Logo } from '@/components/Logo';
import { brand } from '@/lib/brand';
import { BigLink } from './parts';
import { DrawerLinks, short, SideDrawer } from './SideDrawer';

const Doors = styled.div`
  display: grid;
  gap: 10px;

  > a { width: 100%; }
  ${short} { grid-template-columns: 1.3fr 1fr; > a { min-height: 58px; padding: 0 8px; } }
`;

const pages: readonly { name: string; href: string; art: ArtName }[] = [
  { name: 'How it works', href: '/how-it-works', art: 'device' },
  { name: 'What pays', href: '/earn-money', art: 'gem' },
  { name: 'Ranks', href: '/rankings', art: 'rankGold' },
  { name: 'For business', href: '/advertisers', art: 'mega' },
  { name: 'Pricing', href: '/pricing', art: 'scales' },
  { name: 'Questions', href: '/faq', art: 'lens' },
];

/** The website's menu on phones. */
export function SideMenu({ current }: { current: (href: string) => 'page' | undefined }) {
  return (
    <SideDrawer
      logo={
        <Link href="/" aria-label={`${brand} home`}>
          <Logo size={25} />
        </Link>
      }
      foot={
        <Doors>
          <BigLink href="/join">Join free</BigLink>
          <BigLink href="/sign-in" $tone="glass">
            Sign in
          </BigLink>
        </Doors>
      }
    >
      <DrawerLinks links={pages} current={current} />
    </SideDrawer>
  );
}
