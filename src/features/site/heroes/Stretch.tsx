'use client';

import Link from 'next/link';
import { useLayoutEffect, useRef } from 'react';
import styled, { keyframes } from 'styled-components';
import { color, rem } from '@/theme';
import { join, Live, Screen, tag, Top, type Show } from './shared';

const land = keyframes`0% { transform: scaleY(1); } 30% { transform: scaleY(0.82); } 65% { transform: scaleY(1.06); } 100% { transform: scaleY(1); }`;

const Words = styled.h1`
  position: absolute;
  z-index: 3;
  inset: 66px 20px auto;
  font-family: var(--hero-stretch), sans-serif;
  font-size: ${rem(31)};
  font-weight: 900;
  font-variation-settings: 'wdth' 118;
  line-height: 1.02;
  letter-spacing: -0.035em;
`;

const Stand = styled(Live)`
  position: absolute;
  z-index: 2;
  left: 50%;
  bottom: calc(126px + 21.5cqh);
  width: min(101cqw, calc((78.5cqh - 250px) * 1.1));
  transform: translateX(-50%);
`;

/** The number is the floor the robot stands on. Its letters get wider or narrower to fill the screen. */
const Floor = styled.output`
  position: absolute;
  z-index: 1;
  inset: auto 14px 126px;
  height: 22cqh;
  color: ${color.ink};
  font-family: var(--hero-stretch), sans-serif;
  font-size: 30.2cqh;
  font-weight: 900;
  line-height: 22.4cqh;
  letter-spacing: -0.03em;
  white-space: nowrap;

  > span { display: block; width: max-content; transform-origin: 0 100%; }
  > span > span { display: block; transform-origin: 50% 100%; animation: ${land} 0.5s cubic-bezier(0.3, 0.8, 0.4, 1); }
`;

const Foot = styled.div`
  position: absolute;
  z-index: 4;
  inset: auto 14px 14px;

  p { display: flex; justify-content: space-between; margin-bottom: 10px; padding: 0 4px; font-size: ${rem(16)}; font-weight: 700; }
  a { ${join} border-radius: 18px; background: ${color.money}; color: ${color.ink}; font-family: var(--hero-stretch), sans-serif; font-weight: 900; font-variation-settings: 'wdth' 112; letter-spacing: -0.02em; }
`;

function Fitted({ text }: { text: string }) {
  const box = useRef<HTMLSpanElement>(null);
  useLayoutEffect(() => {
    const el = box.current!;
    const fit = () => {
      const room = el.parentElement!.clientWidth;
      const at = (width: number) => {
        el.style.transform = '';
        el.style.fontVariationSettings = `'wdth' ${width}`;
        return el.offsetWidth;
      };
      let [low, high] = [50, 150];
      for (let i = 0; i < 7; i++) {
        const middle = (low + high) / 2;
        if (at(middle) > room) high = middle;
        else low = middle;
      }
      const got = at(low);
      el.style.transform = `scaleX(${room / got})`;
    };
    fit();
    void document.fonts.ready.then(fit);
    const watch = new ResizeObserver(fit);
    watch.observe(el.parentElement!);
    return () => watch.disconnect();
  }, [text]);
  return (
    <span ref={box}>
      <span key={text}>{text}</span>
    </span>
  );
}

export function Stretch({ show }: { show: Show }) {
  const { ad, screen, money } = show;
  return (
    <Screen ref={show.space} $fill={color.sky} $ink={color.ink}>
      <Top />
      <Words>Your attention is worth</Words>
      <Stand show={show} />
      <Floor aria-label={`${tag(money)} so far`}>
        <Fitted text={tag(money)} />
      </Floor>
      <Foot>
        <p>
          <span>{ad.seconds}-second ad</span>
          <span>
            {screen.done} of {screen.parts} steps paid
          </span>
        </p>
        <Link href="/join">Create my account</Link>
      </Foot>
    </Screen>
  );
}
