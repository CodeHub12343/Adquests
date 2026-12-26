'use client';

import { useEffect, useState } from 'react';
import styled from 'styled-components';
import { rem } from '@/theme';
import { useWatching } from '../useWatching';
import { Board } from './Board';
import { Card } from './Card';
import { Comic } from './Comic';
import { Feed } from './Feed';
import { Magazine } from './Magazine';
import { Poster } from './Poster';
import { Receipt } from './Receipt';
import { Sentence } from './Sentence';
import { Stretch } from './Stretch';
import { Vending } from './Vending';
import type { Show } from './shared';

const designs = [
  { name: 'Poster', Hero: Poster },
  { name: 'Receipt', Hero: Receipt },
  { name: 'Big number', Hero: Stretch },
  { name: 'Sentence', Hero: Sentence },
  { name: 'Full-screen ad', Hero: Feed },
  { name: 'Magazine cover', Hero: Magazine },
  { name: 'Airport board', Hero: Board },
  { name: 'Comic', Hero: Comic },
  { name: 'Vending machine', Hero: Vending },
  { name: 'Trading card', Hero: Card },
] as const;

const Frame = styled.main`
  display: grid;
  grid-template-rows: auto minmax(0, 1fr);
  max-width: 430px;
  height: 100svh;
  min-height: 600px;
  max-height: 932px;
  margin: 0 auto;
`;

/** Not part of any design: it only switches between them. */
const Bar = styled.nav`
  display: grid;
  grid-template-columns: 52px 1fr 52px;
  align-items: center;
  height: 52px;
  background: #000;
  color: #fff;

  button { height: 52px; }
  svg { margin: auto; }
  select { width: 100%; height: 44px; border: 0; border-radius: 10px; background: #fff; color: #000; font-size: ${rem(18)}; font-weight: 700; text-align: center; text-align-last: center; appearance: none; }
`;

const arrow = (d: string) => (
  <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d={d} />
  </svg>
);

function One({ Hero }: { Hero: (p: { show: Show }) => React.ReactNode }) {
  const show = useWatching();
  return <Hero show={show} />;
}

export function HeroChoice() {
  const [at, setAt] = useState(0);
  // A link such as /samples/heroes#6 opens that one.
  useEffect(() => {
    const read = () => {
      const n = Number(location.hash.slice(1));
      if (designs[n - 1]) setAt(n - 1);
    };
    read();
    addEventListener('hashchange', read);
    return () => removeEventListener('hashchange', read);
  }, []);
  const go = (n: number) => {
    const to = (n + designs.length) % designs.length;
    history.replaceState(null, '', `#${to + 1}`);
    setAt(to);
  };
  const { name, Hero } = designs[at]!;
  return (
    <Frame>
      <Bar aria-label="Designs to choose from">
        <button type="button" aria-label="The one before" onClick={() => go(at - 1)}>
          {arrow('M15 5 L8 12 L15 19')}
        </button>
        <select aria-label="Design" value={at} onChange={(e) => go(Number(e.target.value))}>
          {designs.map((d, i) => (
            <option key={d.name} value={i}>
              {i + 1}. {d.name}
            </option>
          ))}
        </select>
        <button type="button" aria-label="The next one" onClick={() => go(at + 1)}>
          {arrow('M9 5 L16 12 L9 19')}
        </button>
      </Bar>
      <One key={name} Hero={Hero} />
    </Frame>
  );
}
