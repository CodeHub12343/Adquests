'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import styled from 'styled-components';
import { color, rem } from '@/theme';

const Bar = styled.nav`
  display: grid;
  flex: none;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  height: 60px;
  font-size: ${rem(14)};
  font-weight: 600;

  a {
    position: relative;
    display: flex;
    align-items: center;
    justify-content: center;
    padding-bottom: 9px;
    border-radius: 16px;
    color: ${color.textMuted};
    transition: color 0.2s;
  }

  a:hover, a[aria-current] { color: ${color.white}; }

  a[aria-current]::after {
    content: '';
    position: absolute;
    bottom: 14px;
    width: 22px;
    height: 3px;
    border-radius: 2px;
    background: ${color.money};
  }
`;

const places = [
  { href: '/app/dashboard', label: 'Orbit' },
  { href: '/app/ai-assistant', label: 'Ask AI' },
  { href: '/app/rankings', label: 'Ranks' },
  { href: '/app/wallet', label: 'Wallet' },
];

export function AppNav() {
  const path = usePathname();
  return (
    <Bar aria-label="Main">
      {places.map(({ href, label }) => (
        <Link key={href} href={href} aria-current={path.startsWith(href) ? 'page' : undefined}>
          {label}
        </Link>
      ))}
    </Bar>
  );
}
