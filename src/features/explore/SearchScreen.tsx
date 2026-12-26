'use client';

import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useState } from 'react';
import styled from 'styled-components';
import { Art } from '@/components/Art';
import { Button, ButtonLink } from '@/components/Button';
import { Frame } from '@/components/Frame';
import { comparison } from '@/data/comparison';
import { useMember, waitFor } from '@/features/account/useMember';
import { highestPay, shortest } from '@/features/ads/matching';
import { maxReward } from '@/features/ads/milestones';
import { useAds } from '@/features/ads/useAds';
import { exampleSearch } from '@/features/ask/answers';
import { formatMoney } from '@/lib/money';
import { plural } from '@/lib/words';
import { color, fit, motion, rem } from '@/theme';
import { explorePaths } from './paths';
import { search, understand, without } from './search';

const Want = styled.label`
  display: block;
  margin: ${fit(0, 10)} 2px 0;
  color: ${color.textDim};
  font-size: ${rem(16)};

  input {
    display: block;
    width: 100%;
    height: 50px;
    padding: 0;
    border: 0;
    border-bottom: 2px solid ${color.edge};
    border-radius: 0;
    background: none;
    color: ${color.white};
    font-size: ${rem(25)};
    font-weight: 300;
    letter-spacing: -0.01em;
    outline-offset: 4px;
  }
  input::placeholder { color: ${color.textMuted}; opacity: 0.8; }
`;

const Tags = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  min-height: 44px;
  margin-top: 20px;
  color: ${color.textDim};
  font-size: ${rem(16)};

  button {
    display: flex;
    align-items: center;
    gap: 8px;
    min-height: 44px;
    padding: 0 14px 0 17px;
    border-radius: 22px;
    background: ${color.money};
    color: ${color.ink};
    font-weight: 700;
  }
  button:hover { filter: brightness(1.1); }
`;

const Heading = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  min-height: 44px;
  margin: 12px -8px 4px 2px;

  h1 { font-size: ${rem(17)}; font-weight: 700; }
  button { min-height: 44px; padding: 0 10px; border-radius: 22px; font-size: ${rem(16)}; font-weight: 600; }
`;

const Found = styled(Link)`
  display: flex;
  align-items: center;
  gap: 12px;
  min-height: 104px;
  margin: 0 -12px;
  padding: 2px 16px 2px 6px;
  border-radius: 30px;
  transition: background-color 0.2s;

  &:hover { background: rgba(255, 255, 255, 0.099); }

  img { flex: none; object-fit: contain; }
  > span { flex: 1; min-width: 0; color: ${color.textDim}; font-size: ${rem(16)}; }
  strong { display: block; margin-bottom: 5px; color: ${color.white}; font-size: clamp(${rem(18)}, 5.65vw, ${rem(22)}); line-height: 1.1; }
  > b { color: ${color.moneySoft}; font-size: ${rem(30)}; font-weight: 300; letter-spacing: -0.03em; }
`;

const Empty = styled.div`
  padding: ${fit(10, 34)} 8px;
  text-align: center;

  img { margin: 0 auto; animation: ${motion.hunt} 4s ease-in-out infinite; }
  p { margin: 14px 0 20px; font-size: ${rem(21)}; font-weight: 600; line-height: 1.3; }
  button { margin: 0 auto; padding: 0 28px; }
`;

export function SearchScreen() {
  const ads = useAds();
  const member = useMember();
  const [words, setWords] = useState(useSearchParams().get('q') ?? '');
  const [byPay, setByPay] = useState(true);

  const tags = understand(words, ads);
  const found = (byPay ? highestPay : shortest)(search(ads, tags));
  const wish = tags.map((t) => t.name).join(', ');
  const waiting = member.waitingFor.includes(wish);
  const both = [comparison.left.ad, comparison.right.ad].every((id) => found.some((ad) => ad.id === id));

  const change = (next: string) => {
    setWords(next);
    // Keeps the address up to date, so coming back from an ad shows the same results.
    window.history.replaceState(null, '', explorePaths.search(next));
  };

  return (
    <Frame back={explorePaths.explore} backLabel="Back to explore">
      <Want>
        Say what you want
        <input type="text" value={words} onChange={(e) => change(e.target.value)} placeholder={exampleSearch(member.rank)} maxLength={120} autoComplete="off" enterKeyHint="search" />
      </Want>
      <Tags role="group" aria-label="What I understood">
        {tags.map((t) => (
          <button key={t.name} type="button" aria-label={`Remove ${t.name}`} onClick={() => change(without(words, t))}>
            {t.name}
            <svg width="14" height="14" viewBox="0 0 14 14" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true">
              <path d="M3 3 L11 11 M11 3 L3 11" />
            </svg>
          </button>
        ))}
        {!tags.length && 'Try a topic, a length or an amount.'}
      </Tags>
      <Heading>
        <h1 aria-live="polite">{plural(found.length, 'ad')} for you</h1>
        {found.length > 1 && (
          <button type="button" onClick={() => setByPay(!byPay)}>
            {byPay ? 'Highest pay first' : 'Shortest first'}
          </button>
        )}
      </Heading>
      {found.map((ad) => (
        <Found key={ad.id} href={`/app/advertisements/${ad.id}`}>
          <Art name={ad.art} alt="" width={100} loading="eager" style={{ height: 100 }} />
          <span>
            <strong>{ad.brand}</strong>
            {ad.seconds} seconds
          </span>
          <b>{formatMoney(maxReward(ad))}</b>
        </Found>
      ))}
      {!found.length && (
        <Empty>
          <Art name="lens" alt="" width={170} />
          <p>Nothing like that right now</p>
          <Button $tone="white" $wide={false} $height={56} $size={17} aria-live="polite" onClick={() => waitFor(wish)}>
            {waiting ? 'I’ll tell you' : 'Tell me when there is'}
          </Button>
        </Empty>
      )}
      {both && (
        <ButtonLink href={explorePaths.compare} $tone="glass" $height={50} $size={16} style={{ marginTop: 14 }}>
          Compare the two phones
        </ButtonLink>
      )}
    </Frame>
  );
}
