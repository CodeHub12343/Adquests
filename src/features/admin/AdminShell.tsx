'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import styled from 'styled-components';
import { Notice } from '@/components/Notice';
import { WhenReady } from '@/components/WhenReady';
import { Act } from '@/features/portal/parts';
import { Page } from '@/features/portal/Portal';
import { arrives, short, SideDrawer, sideways } from '@/features/site/SideDrawer';
import { narrow, wide } from '@/features/site/size';
import { brandParts } from '@/lib/brand';
import { color, layer, rem } from '@/theme';
import { adminParts } from './links';
import { Face } from './parts';
import type { Staff } from './types';
import { may, roles, whoMay } from './staff';
import { isDeskOpen, openDesk, refreshDesk, signOut, stillHere, useAdmin, type Desk } from './useAdmin';

const Inside = styled.div`
  position: relative;
  max-width: 1560px;
  margin: 0 auto;
  padding: 24px ${wide(18, 3.4, 56)} 64px;

  ${narrow} { padding: 16px 20px 48px; }
`;

const Bar = styled.div`
  position: relative;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
`;

const Brand = styled(Link)`
  flex: 1;
  font-size: ${rem(22)};
  font-weight: 800;
  font-style: italic;
  line-height: 1.1;
  letter-spacing: -0.02em;

  > span { color: ${color.sky}; }
  small { display: block; margin-top: 3px; color: ${color.textDim}; font-size: ${rem(15)}; font-style: normal; font-weight: 600; letter-spacing: 0; }
`;

export const AdminLogo = ({ href }: { href: string }) => (
  <Brand href={href}>
    {brandParts[0]}
    <span>{brandParts[1]}</span>
    <small>admin</small>
  </Brand>
);

const Dock = styled.nav`
  display: flex;
  gap: 4px;
  padding: 6px;
  border-radius: 34px;
  background: ${color.deep};

  ${narrow} { display: none; }
  a {
    display: flex;
    align-items: center;
    min-height: 50px;
    padding: 0 ${wide(12, 1.5, 22)};
    border-radius: 26px;
    color: ${color.textSoft};
    font-weight: 700;
  }
  a:hover { background: ${color.raised}; color: ${color.white}; }
  a[aria-current] { background: ${color.white}; color: ${color.ink}; }
  :root[data-contrast] & { box-shadow: inset 0 0 0 1.5px #fff; }
`;

const Me = styled.div`
  display: flex;
  flex: 1;
  justify-content: flex-end;

  ${narrow} { display: none; }
  button { display: flex; align-items: center; gap: 12px; min-height: 50px; font-weight: 600; }
  button:hover { text-decoration: underline; text-underline-offset: 5px; }
`;

const Sub = styled.nav`
  display: flex;
  justify-content: center;
  gap: 30px;
  margin-top: 10px;

  a {
    display: flex;
    flex: none;
    align-items: center;
    justify-content: center;
    min-width: 30px;
    min-height: 46px;
    border-bottom: 3px solid transparent;
    color: ${color.textSoft};
    font-weight: 600;
  }
  a:hover { color: ${color.white}; }
  a[aria-current] { border-color: ${color.money}; color: ${color.white}; font-weight: 700; }
  /* On phones this is a strip to swipe, so the part's other pages are one tap away. */
  ${narrow} {
    justify-content: flex-start;
    gap: 14px;
    font-size: ${rem(15)};
    margin: 12px -20px 0;
    padding: 0 20px;
    overflow-x: auto;
    scrollbar-width: none;
  }
`;

const Parts = styled.nav`
  padding: 0 12px 16px 28px;

  ${sideways} { display: grid; grid-template-columns: 1fr 1fr; gap: 0 20px; }
  section { ${arrives} }
  p { margin-top: 8px; color: ${color.textDim}; font-size: ${rem(15)}; font-weight: 600; }
  /* Two columns, or one when the words are too big for that. */
  div { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 6.6rem), 1fr)); gap: 0 12px; }
  a { display: flex; align-items: center; min-height: 46px; font-size: ${rem(20)}; font-weight: 600; line-height: 1.15; letter-spacing: -0.01em; }
  a[aria-current] { color: ${color.moneySoft}; font-weight: 800; font-style: italic; }
`;

const You = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 12px;

  > div { flex: 1 1 4.4rem; min-width: 0; line-height: 1.25; }
  > button { flex: 0 1 auto; }
  ${short} { > span { display: none; } }
  small { display: block; font-size: ${rem(15)}; }
`;

const Looking = styled.p`
  margin-top: 18px;
  padding: 14px 22px;
  border-radius: 24px;
  background: ${layer.fill};
  font-weight: 600;
`;

function PhoneMenu({ path, me, leave }: { path: string; me: Staff; leave: () => void }) {
  return (
    <SideDrawer
      logo={<AdminLogo href="/admin" />}
      foot={
        <You>
          <Face name={me.name[0]!} art={me.art} size={48} />
          <div>
            <strong>{me.name}</strong>
            <small>{roles[me.role].name}</small>
          </div>
          <Act type="button" onClick={leave}>
            Sign out
          </Act>
        </You>
      }
    >
      <Parts aria-label="Pages">
        {adminParts.map((part, i) => (
          <section key={part.name} style={{ '--at': i } as CSSProperties}>
            <p>{part.name}</p>
            <div>
              {part.pages.map((p) => (
                <Link key={p.href} href={p.href} aria-current={p.href === path ? 'page' : undefined}>
                  {p.name}
                </Link>
              ))}
            </div>
          </section>
        ))}
      </Parts>
    </SideDrawer>
  );
}

function Frame({ children }: { children: ReactNode }) {
  const { a, me } = useAdmin();
  const path = usePathname();
  const strip = useRef<HTMLElement>(null);
  const part = adminParts.find((x) => x.pages.some((p) => p.href === path)) ?? adminParts[0];

  useEffect(() => {
    const timer = setInterval(refreshDesk, 30_000);
    window.addEventListener('focus', refreshDesk);
    window.addEventListener('pageshow', refreshDesk);
    const moves = ['pointerdown', 'keydown', 'wheel', 'touchmove'] as const;
    moves.forEach((m) => window.addEventListener(m, stillHere, { passive: true }));
    return () => {
      clearInterval(timer);
      window.removeEventListener('focus', refreshDesk);
      window.removeEventListener('pageshow', refreshDesk);
      moves.forEach((m) => window.removeEventListener(m, stillHere));
    };
  }, []);

  useEffect(() => {
    const chosen = strip.current?.querySelector<HTMLElement>('[aria-current]');
    if (chosen && strip.current) strip.current.scrollLeft = chosen.offsetLeft - 60;
  }, [path]);

  const page = part.pages.find((p) => p.href === path);
  const area = page && 'area' in page ? page.area : undefined;
  const looking = area && !may(me, area) ? whoMay(a, area, me) : undefined;

  const leave = () => void signOut();

  return (
    <Inside>
      <header>
        <Bar>
          <AdminLogo href="/admin" />
          <Dock aria-label="Main">
            {adminParts.map((x) => (
              <Link key={x.name} href={x.pages[0].href} aria-current={x === part ? 'true' : undefined}>
                {x.name}
              </Link>
            ))}
          </Dock>
          <Me>
            <button type="button" aria-label={`${me.name}, sign out`} onClick={leave}>
              Sign out
              <Face name={me.name[0]!} art={me.art} size={48} />
            </button>
          </Me>
          <PhoneMenu path={path} me={me} leave={leave} />
        </Bar>
        <Sub ref={strip} aria-label={`In ${part.name}`}>
          {part.pages.map((p) => (
            <Link key={p.href} href={p.href} aria-current={p.href === path ? 'page' : undefined}>
              {p.name}
            </Link>
          ))}
        </Sub>
      </header>
      {looking && <Looking>You can look around here, but you can’t change anything. That’s {looking.name}’s job.</Looking>}
      <main style={{ marginTop: 26 }}>{children}</main>
    </Inside>
  );
}

/** The frame around every admin page. It signs people out when they've been quiet for a while. */
export function AdminShell({ desk, children }: { desk: Desk; children: ReactNode }) {
  const [ready, setReady] = useState(false);
  useLayoutEffect(() => {
    // Coming back to a page can bring back older records, so what's already open wins.
    if (isDeskOpen()) void refreshDesk();
    else openDesk(desk);
    setReady(true);
  }, [desk]);

  return (
    <Page>
      <WhenReady>
        {ready && <Frame>{children}</Frame>}
        <Notice />
      </WhenReady>
    </Page>
  );
}
