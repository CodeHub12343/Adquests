'use client';

import Link from 'next/link';
import styled, { keyframes } from 'styled-components';
import { color, rem } from '@/theme';
import { join, Live, Screen, Top, type Show } from './shared';

const glance = keyframes`
  0%, 34% { transform: translate(20%, 34%); }
  40%, 62% { transform: translate(-26%, 6%); }
  68%, 100% { transform: translate(20%, 34%); }
`;
const blink = keyframes`0%, 45%, 51%, 100% { transform: scaleY(1); } 48% { transform: scaleY(0.06); }`;

const Title = styled.h1`
  font-family: var(--hero-poster), sans-serif;
  font-weight: 900;
  line-height: 1;
`;

/** The word fills the screen edge to edge, and its two Os are eyes. */
const Look = styled.span`
  position: absolute;
  inset: 62px 12px auto;
  display: flex;
  justify-content: space-between;
  height: 29cqh;
  color: ${color.ink};

  > svg { width: 20.5%; height: 100%; }
`;

const Eye = styled.span`
  width: 25.5%;
  border-radius: 14cqw;
  padding: 5.4cqw 5cqw;
  background: ${color.ink};

  > span {
    display: grid;
    place-items: center;
    height: 100%;
    border-radius: 10cqw;
    background: ${color.shell};
    overflow: clip;
    animation: ${blink} 5s infinite;
  }
  > span::after {
    content: '';
    width: 9cqw;
    height: 9cqw;
    border-radius: 50%;
    background: ${color.ink};
    animation: ${glance} 6s cubic-bezier(0.7, 0, 0.2, 1) infinite;
  }
`;

const Stand = styled(Live)`
  position: absolute;
  z-index: 2;
  left: 50%;
  bottom: 178px;
  width: min(101cqw, 100cqh - 300px);
  transform: translateX(-50%);
`;

/** A strip pasted across the front. */
const Strip = styled.span`
  position: absolute;
  z-index: 3;
  left: -6cqw;
  right: -6cqw;
  bottom: 128px;
  display: flex;
  justify-content: center;
  padding: 0.05em 0 0.09em;
  background: ${color.money};
  color: ${color.ink};
  font-size: min(27cqw, 15cqh);
  line-height: 0.92;
  white-space: nowrap;
  letter-spacing: -0.01em;
  transform: rotate(-4deg);
`;

const Foot = styled.div`
  position: absolute;
  z-index: 4;
  inset: auto 20px 16px;
  display: grid;
  grid-template-columns: 1fr auto;
  gap: 14px;
  align-items: center;

  p { font-size: ${rem(16)}; font-weight: 700; line-height: 1.22; }
  a { ${join} padding: 0 24px; border-radius: 6px; background: ${color.ink}; color: ${color.white}; font-family: var(--hero-poster), sans-serif; font-size: ${rem(27)}; font-weight: 900; text-transform: uppercase; }
`;

export function Poster({ show }: { show: Show }) {
  return (
    <Screen ref={show.space} $fill={color.coral} $ink={color.ink}>
      <Top />
      <Title aria-label="Look. Get paid.">
        <Look aria-hidden="true">
          <svg viewBox="0 0 60 200" preserveAspectRatio="none" fill="currentColor"><path d="M0 0H27V170H60V200H0Z" /></svg>
          <Eye><span /></Eye>
          <Eye><span /></Eye>
          <svg viewBox="0 0 74 200" preserveAspectRatio="none" fill="currentColor"><path d="M0 0H27V76L45 0H74L48 96L75 200H46L27 118V200H0Z" /></svg>
        </Look>
        <Strip aria-hidden="true">GET PAID</Strip>
      </Title>
      <Stand show={show} />
      <Foot>
        <p>Watch an ad, say what you think, keep the money.</p>
        <Link href="/join">Join free</Link>
      </Foot>
    </Screen>
  );
}
