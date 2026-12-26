'use client';

import Link from 'next/link';
import { useState } from 'react';
import styled from 'styled-components';
import { Art } from '@/components/Art';
import { BackLink } from '@/components/BackLink';
import { Button, ButtonLink } from '@/components/Button';
import { Hidden } from '@/components/Hidden';
import { Icon } from '@/components/Icon';
import { Pills } from '@/components/Pills';
import { Column, Screen, TopBar } from '@/components/Screen';
import { useMember } from '@/features/account/useMember';
import { useAds } from '@/features/ads/useAds';
import { formatMoney, shortMoney } from '@/lib/money';
import { plural } from '@/lib/words';
import { color, fit, rem } from '@/theme';
import { bigPay, placesFor, quickSeconds, searchFor, type Filters } from './map';
import { explorePaths } from './paths';
import { useMap } from './useMap';
import { WorldMap } from './WorldMap';

const Into = styled(Link)`
  display: flex;
  flex: 1;
  align-items: center;
  justify-content: space-between;
  height: 52px;
  margin-left: 6px;
  padding: 0 20px;
  border-radius: 26px;
  background: ${color.deep};
  box-shadow: inset 0 0 0 1.5px rgba(255, 255, 255, 0.37);
  color: ${color.textSoft};
  font-size: ${rem(17)};

  svg { color: ${color.white}; }
`;

const Filter = styled(Pills)`
  flex: none;
  margin: ${fit(8, 14)} 0 ${fit(2, 8)};

  button { min-height: 44px; padding: 0 15px; background: ${color.card}; }
  button[aria-pressed='true'] { background: ${color.white}; }
`;

const Panel = styled.section`
  position: relative;
  flex: none;
  margin: auto -2px 0;
  padding: ${fit(14, 18)} 18px 18px;
  border-radius: 32px;
  background: ${color.sheet};
  box-shadow: inset 0 0 0 1.5px rgba(255, 255, 255, 0.28);

  :root[data-contrast] & { background: #000; box-shadow: inset 0 0 0 1.5px #fff; }

  h1 { font-size: ${rem(25)}; font-weight: 700; line-height: 1.1; }
  p { max-width: 62%; margin-top: 6px; color: ${color.textSoft}; font-size: ${rem(16)}; line-height: 1.3; }
  > div { min-height: ${fit(68, 106)}; padding: 0 2px; }
  img { position: absolute; right: 8px; top: -34px; object-fit: contain; }
`;

const List = styled.ul`
  margin: 8px -6px 0;
  padding: 0;
  list-style: none;

  a {
    display: flex;
    align-items: center;
    gap: 14px;
    min-height: 72px;
    padding: 4px 14px 4px 8px;
    border-radius: 26px;
    transition: background-color 0.2s;
  }
  a:hover { background: rgba(255, 255, 255, 0.099); }
  a > span { flex: 1; font-size: ${rem(20)}; font-weight: 700; }
  a > span:last-child { flex: none; text-align: right; }
  small { display: block; color: ${color.textDim}; font-size: ${rem(15)}; font-weight: 500; }
  b { color: ${color.moneySoft}; font-size: ${rem(21)}; font-weight: 500; }
`;

const Nothing = styled.p`
  padding: ${fit(40, 90)} 30px 20px;
  font-size: ${rem(20)};
  font-weight: 600;
  line-height: 1.35;
  text-align: center;
  text-wrap: balance;
`;

const off: Filters = { quick: false, big: false };
/** Kept while the app is open, so coming back from an ad shows the same view. */
let kept = { filters: off, list: false };

export function ExploreScreen() {
  const { rank } = useMember();
  const ads = useAds();
  const map = useMap();
  const [view, setView] = useState(kept);
  const change = (next: Partial<typeof kept>) => {
    kept = { ...view, ...next };
    setView(kept);
  };
  const { filters, list } = view;
  const least = bigPay(rank);
  const places = placesFor(ads, filters, least);
  const here = places[map.index]!;
  const words = (p: (typeof places)[number]) => explorePaths.search(searchFor(p, filters, least));
  const rows = places.filter((p) => p.count).sort((a, b) => b.up - a.up);

  const tools = [
    { name: `Under ${quickSeconds}s`, on: filters.quick, tap: () => change({ filters: { ...filters, quick: !filters.quick } }) },
    { name: `${shortMoney(least)} and up`, on: filters.big, tap: () => change({ filters: { ...filters, big: !filters.big } }) },
    { name: 'As a list', on: list, tap: () => change({ list: !list }) },
  ];

  return (
    <Screen>
      <Column $side={16} $top={42} $bottom={32}>
        <TopBar>
          <BackLink href="/app/dashboard" label="Back to Orbit" />
          <Into href={explorePaths.search()}>
            What are you into?
            <Icon name="search" size={22} />
          </Into>
        </TopBar>
        <Filter $size={15} role="group" aria-label="Show">
          {tools.map((t) => (
            <button key={t.name} type="button" aria-pressed={t.on} onClick={t.tap}>
              {t.name}
            </button>
          ))}
        </Filter>
        {list ? (
          <>
            <Hidden as="h1">Topics</Hidden>
            <List>
              {rows.map((p) => (
                <li key={p.id}>
                  <Link href={words(p)}>
                    <Art name={p.art} alt="" width={54} loading="eager" />
                    <span>
                      {p.name}
                      <small>{plural(p.count, 'ad')}</small>
                    </span>
                    <span>
                      <small>up to</small>
                      <b>{formatMoney(p.up)}</b>
                    </span>
                  </Link>
                </li>
              ))}
            </List>
            {!rows.length && <Nothing>No ads fit both of those right now.</Nothing>}
          </>
        ) : (
          <>
            <div style={{ margin: '0 -16px' }}>
              <WorldMap places={places} map={map} />
            </div>
            <Panel aria-live="polite">
              <div>
                <h1>{here.name}</h1>
                <p>{here.count ? `${plural(here.count, 'ad')}, up to ${formatMoney(here.up)}` : 'Nothing with those filters.'}</p>
              </div>
              <Art name={here.product} alt="" width={136} loading="eager" style={{ height: 136 }} />
              {here.count ? (
                <ButtonLink href={words(here)}>{here.count === 1 ? 'See it' : `See all ${here.count}`}</ButtonLink>
              ) : (
                <Button $tone="white" onClick={() => change({ filters: off })}>
                  Clear the filters
                </Button>
              )}
            </Panel>
          </>
        )}
      </Column>
    </Screen>
  );
}
