'use client';

import { useEffect, useState } from 'react';
import styled from 'styled-components';
import { color } from '@/theme';
import { BigLink } from './parts';

/** Marks a place that already has its own join button, so the dock steps aside. */
export const ownJoinButton = { 'data-own-join': '' };

const Bar = styled.div<{ $up: boolean }>`
  display: none;
  position: fixed;
  z-index: 20;
  inset: auto 12px calc(12px + env(safe-area-inset-bottom));
  padding: 8px;
  border-radius: 40px;
  background: ${color.deep};
  box-shadow: inset 0 0 0 1.5px ${color.track};
  transform: translateY(${({ $up }) => ($up ? '0' : 'calc(100% + 40px)')});
  visibility: ${({ $up }) => ($up ? 'visible' : 'hidden')};
  transition: transform 0.35s cubic-bezier(0.2, 0.9, 0.3, 1), visibility 0.35s;

  @media (max-width: 900px) { display: flex; }
  @media (min-width: 520px) { left: auto; width: 440px; }

  > a { flex: 1; min-height: 56px; padding: 0 14px; }
  > a:first-child { flex: none; background: none; box-shadow: none; }
`;

/** On phones, the join button stays in reach of a thumb while the page scrolls. */
export function JoinDock() {
  const [up, setUp] = useState(false);

  useEffect(() => {
    const showing = new Set<Element>();
    const watch = new IntersectionObserver((entries) => {
      for (const { target, isIntersecting } of entries) if (isIntersecting) showing.add(target);
      else showing.delete(target);
      setUp(showing.size === 0);
    });
    document.querySelectorAll('[data-own-join]').forEach((place) => watch.observe(place));
    return () => watch.disconnect();
  }, []);

  return (
    <Bar $up={up}>
      <BigLink href="#try" $tone="glass">
        Try one
      </BigLink>
      <BigLink href="/join">Create my account</BigLink>
    </Bar>
  );
}
