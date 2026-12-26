'use client';

import { useEffect, useRef, useState, type CSSProperties } from 'react';
import styled, { css } from 'styled-components';
import { Art, type ArtName } from '@/components/Art';
import { useTerms } from '@/features/pricing/TermsProvider';
import { Robot } from '@/features/robot/Robot';
import type { Mood } from '@/features/robot/types';
import { shortMoney } from '@/lib/money';
import { prefersReducedMotion } from '@/lib/reducedMotion';
import { color, motion, rem } from '@/theme';
import { narrow, type, wide } from '../size';

/** How far you scroll for each step, as a share of the window's height. */
const each = 80;
const flat = '@media (max-height: 520px)';

type Stop = { word: string; text: string; fill: string; mood: Mood; props: readonly [ArtName, ArtName] };

const stopsWith = (first: string): readonly Stop[] => [
  { word: 'Pick', text: 'Tell me what you like. Cars, trainers, snacks, anything. You can change it whenever you want.', fill: color.sky, mood: 'wave', props: ['shoe', 'phones'] },
  { word: 'Watch', text: 'Ads run from 5 seconds to a minute. You see what each step pays before you start.', fill: color.coral, mood: 'listening', props: ['can', 'device'] },
  { word: 'Answer', text: 'A question or two about what you just saw, then your honest rating. Love it or hate it, the pay’s the same.', fill: color.lilac, mood: 'thinking', props: ['lens', 'mega'] },
  { word: 'Earn', text: `Each step pays into your wallet as you finish it. Your first withdrawal opens at ${first}, after a quick ID check.`, fill: color.money, mood: 'thumbsUp', props: ['gem', 'bank'] },
];

const Track = styled.section<{ $stops: number }>`
  position: relative;
  height: calc(100svh + ${({ $stops }) => ($stops - 1) * each}svh);
  margin-top: ${wide(60, 9, 140)};

  ${narrow} { height: calc(100svh + ${({ $stops }) => ($stops - 1) * 55}svh); }
`;

const Stage = styled.div`
  position: sticky;
  top: 0;
  height: 100svh;
  overflow: clip;
  color: ${color.ink};
  transition: background-color 0.45s;

  :root[data-contrast] & { background: #000 !important; color: #fff; }
`;

const Title = styled.h2`
  position: absolute;
  left: ${wide(22, 5, 64)};
  top: ${wide(22, 2.6, 36)};
  font-size: ${type(20, 1.8, 28)};
  font-weight: 700;
  letter-spacing: -0.02em;
`;

const Word = styled.p`
  position: absolute;
  inset: calc(${rem(30)} + 3svh) 0 auto;
  font-size: min(calc(158cqw / var(--letters)), 35svh);
  font-weight: 800;
  font-style: italic;
  line-height: 1;
  letter-spacing: -0.06em;
  text-align: center;
  animation: ${motion.popIn} 0.45s cubic-bezier(0.3, 1.4, 0.5, 1);

  ${flat} { left: ${wide(22, 5, 64)}; top: 44px; font-size: 30svh; text-align: left; }
`;

/** The robot's floor: one flat shape. */
const Floor = styled.div`
  position: absolute;
  left: 50%;
  bottom: 0;
  width: max(130cqw, 110svh);
  height: 36svh;
  border-radius: 50% 50% 0 0 / 34% 34% 0 0;
  background: ${color.ink};
  transform: translateX(-50%);

  ${narrow} { height: 41svh; }
  ${flat} { display: none; }
  :root[data-contrast] & { background: #000; box-shadow: inset 0 0 0 1.5px #fff; }
`;

const Stand = styled.div`
  position: absolute;
  z-index: 2;
  left: 50%;
  bottom: 27svh;
  width: min(92cqw, 50svh);
  transform: translateX(-50%);

  ${narrow} { bottom: 31svh; width: min(112cqw, 54svh); }
  ${flat} { left: auto; right: 9cqw; bottom: 22svh; width: 72svh; transform: none; }
`;

const Thing = styled.div<{ $right?: boolean }>`
  position: absolute;
  z-index: ${({ $right }) => ($right ? 3 : 1)};
  bottom: ${({ $right }) => ($right ? '31svh' : '44svh')};
  ${({ $right }) => css`${$right ? 'right' : 'left'}: calc(50cqw - min(50cqw, 58svh));`}
  width: min(29cqw, 27svh);
  pointer-events: none;
  ${({ $right }) => css`${narrow} { bottom: ${$right ? '36svh' : '50svh'}; }`}
  animation: ${motion.popIn} 0.5s ${({ $right }) => ($right ? '0.12s' : '0.04s')} cubic-bezier(0.3, 1.4, 0.5, 1) backwards;

  img { max-height: 27svh; object-fit: contain; animation: ${motion.bobSmall} 4s ease-in-out infinite; }
  ${flat} { display: none; }
`;

const Words = styled.div`
  position: absolute;
  z-index: 3;
  inset: auto 0 0;
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  gap: 30px;
  align-items: end;
  height: 27svh;
  max-width: 1368px;
  margin: 0 auto;
  padding: 0 ${wide(22, 5, 64)} ${wide(18, 2.6, 40)};
  color: ${color.white};

  > p { max-width: 560px; min-height: 4.1em; font-size: ${type(18, 1.6, 23)}; line-height: 1.38; text-wrap: pretty; }

  ${narrow} {
    display: flex;
    flex-direction: column;
    align-items: stretch;
    justify-content: flex-end;
    gap: 8px;
    height: 33svh;
    /* The join bar sits below. */
    padding-bottom: 92px;
    > p { min-height: 0; margin: 0 auto; text-align: center; }
  }
  @media (max-height: 700px) { > p { font-size: ${rem(17)}; line-height: 1.3; } }
  ${flat} {
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    justify-content: flex-start;
    gap: 6px;
    height: calc(68svh - 44px);
    padding-bottom: 0;
    color: inherit;
    > p { width: 42cqw; margin: 0; text-align: left; }
  }
`;

const Ticks = styled.div`
  display: flex;
  gap: 8px;

  button { flex: 1; min-width: 76px; min-height: 46px; padding-top: 10px; font-size: ${rem(16)}; font-weight: 700; text-align: left; }
  button::before { content: ''; display: block; height: 6px; margin-bottom: 5px; border-radius: 3px; background: ${color.trackIcon}; transition: background-color 0.3s; }
  button[data-done]::before { background: ${color.money}; }

  flex: none;
  ${narrow} { order: -1; button { min-width: 0; text-align: center; } }
  ${flat} { order: 0; width: 42cqw; button[data-done]::before { background: currentColor; } }
`;

/** The page holds still while you scroll through four steps, and the robot acts out each one. */
export function HowItWorks() {
  const stops = stopsWith(shortMoney(useTerms().first));
  const track = useRef<HTMLElement>(null);
  const [at, setAt] = useState(0);
  const stop = stops[at]!;

  useEffect(() => {
    const box = track.current;
    if (!box) return;
    const read = () => {
      const { top, height } = box.getBoundingClientRect();
      const gone = -top / Math.max(1, height - innerHeight);
      setAt(Math.min(stops.length - 1, Math.max(0, Math.round(gone * (stops.length - 1)))));
    };
    read();
    addEventListener('scroll', read, { passive: true });
    addEventListener('resize', read);
    return () => {
      removeEventListener('scroll', read);
      removeEventListener('resize', read);
    };
  }, [stops.length]);

  const go = (n: number) => {
    const box = track.current;
    if (!box) return;
    const { top, height } = box.getBoundingClientRect();
    scrollTo({ top: scrollY + top + ((height - innerHeight) * n) / (stops.length - 1), behavior: prefersReducedMotion() ? 'auto' : 'smooth' });
  };

  return (
    <Track ref={track} $stops={stops.length} aria-labelledby="how">
      <Stage style={{ background: stop.fill }}>
        <Title id="how">How it works</Title>
        <Word key={stop.word} aria-hidden="true" style={{ '--letters': stop.word.length } as CSSProperties}>
          {stop.word}
        </Word>
        <Floor />
        <Thing key={stop.props[0]}>
          <Art name={stop.props[0]} alt="" width={260} style={{ width: '100%', height: 'auto' }} />
        </Thing>
        <Stand>
          <Robot mood={stop.mood} trick={{ name: 'jump', turn: at }} width={520} style={{ width: '100%' }} />
        </Stand>
        <Thing key={stop.props[1]} $right>
          <Art name={stop.props[1]} alt="" width={260} style={{ width: '100%', height: 'auto' }} />
        </Thing>
        <Words>
          <p aria-live="polite">{stop.text}</p>
          <Ticks role="group" aria-label="Steps">
            {stops.map(({ word }, i) => (
              <button key={word} type="button" aria-current={i === at ? 'step' : undefined} data-done={i <= at || undefined} onClick={() => go(i)}>
                {word}
              </button>
            ))}
          </Ticks>
        </Words>
      </Stage>
    </Track>
  );
}
