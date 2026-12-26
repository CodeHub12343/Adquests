'use client';

import Link from 'next/link';
import styled from 'styled-components';
import { Art } from '@/components/Art';
import { Robot } from '@/features/robot/Robot';
import { brand } from '@/lib/brand';
import { color, motion, rem } from '@/theme';
import { ownJoinButton } from './JoinDock';
import { footerLinks } from './links';
import { BigLink, Headline, Inside } from './parts';
import { wide } from './size';

const Ground = styled.footer`
  position: relative;
  margin-top: ${wide(90, 11, 170)};
  overflow: hidden;
`;

const Planet = styled(Art)`
  position: absolute;
  left: 50%;
  top: 132px;
  max-width: none;
  margin-left: -1158px;
  animation: ${motion.spin} 400s linear infinite;
`;

const Invite = styled(Inside)`
  text-align: center;

  h2 { position: relative; }
  h2 b { display: block; }
  > a { position: relative; margin-top: 38px; }
`;

const Columns = styled.div`
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(150px, 100%), 1fr));
  gap: 34px;

  h3 { margin-bottom: 6px; font-size: ${rem(17)}; font-weight: 700; }
  a {
    display: flex;
    align-items: center;
    min-height: 44px;
    color: ${color.textSoft};
    font-size: ${rem(17)};
  }
  a:hover { color: ${color.white}; }
`;

const Note = styled.p`
  margin-top: 44px;
  color: ${color.textDim};
  font-size: ${rem(16)};
  line-height: 1.5;
`;

export type Invitation = { first: string; second: string; label: string; href: string };

export function SiteFooter({ first, second, label, href }: Invitation) {
  return (
    <Ground {...ownJoinButton}>
      <Planet name="planetBig" alt="" width={2316} />
      <Invite>
        <Robot mood="wave" width={260} style={{ margin: '0 auto -8px' }} />
        <Headline as="h2">
          {first} <b>{second}</b>
        </Headline>
        <BigLink href={href}>{label}</BigLink>
      </Invite>
      <Inside $top={wide(80, 9, 140)} style={{ paddingBottom: 44 }}>
        <Columns>
          {footerLinks.map(({ heading, links }) => (
            <nav key={heading} aria-label={heading}>
              <h3>{heading}</h3>
              {links.map((l) => (
                <Link key={l.name} href={l.href}>
                  {l.name}
                </Link>
              ))}
            </nav>
          ))}
        </Columns>
        <Note>{brand} is made by Creative Design Networks. For people 18 and over. Amounts on this site are examples, not promises.</Note>
      </Inside>
    </Ground>
  );
}
