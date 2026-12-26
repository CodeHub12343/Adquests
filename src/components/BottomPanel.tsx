'use client';

import styled from 'styled-components';
import { color, fit } from '@/theme';

/** The panel that fills the bottom of a screen. Put it last in a Column with `$bottom={0}`. */
export const BottomPanel = styled.div<{ $side?: number }>`
  position: relative;
  display: flex;
  flex: none;
  flex-direction: column;
  margin: auto ${({ $side = 22 }) => -$side}px 0;
  padding: 28px ${({ $side = 22 }) => $side}px calc(${fit(14, 34)} + env(safe-area-inset-bottom));
  border-radius: 36px 36px 0 0;
  background: ${color.sheet};
  box-shadow: inset 0 1.5px 0 rgba(255, 255, 255, 0.34);

  :root[data-contrast] & { background: #000; box-shadow: inset 0 0 0 1.5px #fff; }
`;
