'use client';

import styled from 'styled-components';
import { color, column, fit } from '@/theme';

/** One full app screen. The colour fills the window, the content stays phone-width. `$fill` swaps in another solid colour. */
export const Screen = styled.main<{ $fill?: string }>`
  position: relative;
  isolation: isolate;
  min-height: 100vh;
  min-height: 100dvh;
  overflow: hidden;
  background: ${({ $fill = color.ground }) => $fill};
  transition: background-color 0.4s;

  :root[data-contrast] & { background: #000; }
`;

export const Column = styled.div<{ $side?: number; $top?: number; $bottom?: number }>`
  position: relative;
  display: flex;
  flex-direction: column;
  width: 100%;
  max-width: ${column}px;
  min-height: 100vh;
  min-height: 100dvh;
  margin: 0 auto;
  padding: calc(${({ $top = 48 }) => fit(6, $top)} + env(safe-area-inset-top)) ${({ $side = 22 }) => $side}px
    calc(${({ $bottom = 34 }) => fit(Math.min(14, $bottom), $bottom)} + env(safe-area-inset-bottom));
`;

export const TopBar = styled.header`
  position: relative;
  display: flex;
  flex: none;
  align-items: center;
  justify-content: space-between;
  min-height: 44px;
`;
