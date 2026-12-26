'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, type ReactNode } from 'react';
import styled from 'styled-components';
import { Redirect } from '@/components/Redirect';
import { WhenReady } from '@/components/WhenReady';
import { awaitingCheck } from '@/features/business/actions';
import { readyToSpend } from '@/features/business/money';
import { refreshBusiness, useBusiness, useMay } from '@/features/business/useBusiness';
import { DrawerLinks, short, SideDrawer } from '@/features/site/SideDrawer';
import { narrow, wide } from '@/features/site/size';
import { brandParts } from '@/lib/brand';
import { shortMoney } from '@/lib/money';
import { color, rem } from '@/theme';
import { newCampaign, portalLinks } from './links';
import { ActLink, Figure } from './parts';

export const Page = styled.div`
  container: site / inline-size;
  position: relative;
  min-height: 100vh;
  overflow: clip;
  background: ${color.ground};
  font-size: ${rem(17)};
  line-height: 1.45;
`;

const Layout = styled.div`
  position: relative;
  display: grid;
  grid-template-columns: 232px minmax(0, 1fr);
  min-height: 100vh;

  ${narrow} { display: block; min-height: 0; }
`;

const Side = styled.aside`
  background: ${color.deep};
  border-right: 1.5px solid rgba(255, 255, 255, 0.12);

  > div {
    position: sticky;
    top: 0;
    display: flex;
    flex-direction: column;
    height: 100vh;
    min-height: 680px;
    padding: 26px 14px 26px 26px;
  }
  /* On short windows it scrolls with the page, so nothing at the bottom is out of reach. */
  @media (max-height: 679px) { > div { position: static; } }
  ${narrow} { display: none; }
  :root[data-contrast] & { background: #000; border-color: #fff; }
`;

const Item = styled(Link)`
  display: flex;
  align-items: center;
  min-height: 46px;
  margin-left: -6px;
  padding: 0 18px;
  border-radius: 23px;
  color: ${color.textSoft};
  font-weight: 600;

  &:hover { background: rgba(255, 255, 255, 0.099); color: ${color.white}; }
  &[aria-current] { background: ${color.white}; color: ${color.ink}; font-weight: 700; }
`;

const Money = styled.div`
  margin-top: auto;
  padding-top: 24px;
  color: ${color.textDim};
  font-size: ${rem(15)};
  overflow-wrap: anywhere;

  a { margin-top: 14px; }
`;

const Body = styled.div`
  min-width: 0;
  padding: 34px ${wide(18, 3.4, 52)} 60px;

  ${narrow} { padding: 18px 20px 48px; }
`;

const Top = styled.header`
  display: none;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 26px;

  ${narrow} { display: flex; }
`;

const Purse = styled.div`
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  gap: 14px 12px;
  align-items: center;
  font-size: ${rem(15)};
  line-height: 1.3;
  overflow-wrap: anywhere;

  > a[data-wide] { grid-column: 1 / -1; }
  /* Little height: just the two buttons, side by side. */
  ${short} {
    display: flex;
    gap: 10px;
    > div { display: none; }
    > a { flex: 1 1 auto; min-width: 0; min-height: 54px; padding: 0 8px; font-size: ${rem(16)}; }
    > a[data-wide] { order: -1; }
  }
`;

const Brand = styled(Link)`
  display: block;
  font-size: ${rem(22)};
  font-weight: 800;
  font-style: italic;
  line-height: 1.1;
  letter-spacing: -0.02em;

  > span { color: ${color.sky}; }
  small {
    display: block;
    margin-top: 3px;
    color: ${color.textDim};
    font-size: ${rem(15)};
    font-style: normal;
    font-weight: 600;
    letter-spacing: 0;
  }
`;

export const BusinessLogo = ({ href = '/business/dashboard' }: { href?: string }) => (
  <Brand href={href}>
    {brandParts[0]}
    <span>{brandParts[1]}</span>
    <small>for business</small>
  </Brand>
);

const moneyPages: readonly string[] = ['/business/wallet', '/business/invoices'];
const seenBy = (may: ReturnType<typeof useMay>) => portalLinks.filter((l) => may('money') || !moneyPages.includes(l.href));

function PhoneMenu({ current }: { current: (href: string) => 'page' | undefined }) {
  const b = useBusiness();
  const may = useMay();
  return (
    <Top>
      <BusinessLogo />
      <SideDrawer
        logo={<BusinessLogo />}
        foot={
          <Purse>
            <div>
              {b.company.name}
              {may('money') && (
                <div>
                  <b style={{ fontSize: rem(20) }}>{shortMoney(readyToSpend(b))}</b> ready to spend
                </div>
              )}
            </div>
            {may('money') && <ActLink href="/business/wallet">Add money</ActLink>}
            {may('make') && (
              <ActLink href={newCampaign} $tone="primary" data-wide="">
                New campaign
              </ActLink>
            )}
          </Purse>
        }
      >
        <DrawerLinks links={seenBy(may)} current={current} tight />
      </SideDrawer>
    </Top>
  );
}

function Frame({ children }: { children: ReactNode }) {
  const b = useBusiness();
  const may = useMay();
  const path = usePathname();
  const current = (href: string) => (path === href || path.startsWith(`${href}/`) ? 'page' : undefined);

  /** Something's about to change without anyone here doing it: money landing, or an ad coming back from its check. */
  const arriving = b.entries.some((e) => e.coming && e.amount > 0);
  const checking = b.campaigns.some(awaitingCheck);
  useEffect(() => {
    if (!arriving && !checking) return;
    const timer = setInterval(() => !document.hidden && void refreshBusiness(), arriving ? 4000 : 20_000);
    return () => clearInterval(timer);
  }, [arriving, checking]);

  if (!b.joined) return <Redirect to="/business/start" />;

  return (
    <Layout>
      <Side>
        <div>
          <BusinessLogo />
          {may('make') ? (
            <ActLink href={newCampaign} $tone="primary" style={{ margin: '26px 12px 18px 0', padding: '0 16px', fontSize: rem(17) }}>
              New campaign
            </ActLink>
          ) : (
            <div style={{ height: 26 }} />
          )}
          <nav aria-label="Main">
            {seenBy(may).map((l) => (
              <Item key={l.href} href={l.href} aria-current={current(l.href)}>
                {l.name}
              </Item>
            ))}
          </nav>
          <Money>
            <div>{b.company.name}</div>
            {may('money') && (
              <>
                <Figure $size={rem(38)} style={{ marginTop: 4, color: color.white }}>
                  {shortMoney(readyToSpend(b))}
                </Figure>
                <div>ready to spend</div>
                <ActLink href="/business/wallet">Add money</ActLink>
              </>
            )}
          </Money>
        </div>
      </Side>
      <Body>
        <PhoneMenu current={current} />
        <main>{children}</main>
      </Body>
    </Layout>
  );
}

/** The frame around every business page: the menu, the money that's ready, and the page itself. */
export function Portal({ children }: { children: ReactNode }) {
  return (
    <Page>
      <WhenReady>
        <Frame>{children}</Frame>
      </WhenReady>
    </Page>
  );
}
