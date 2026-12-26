'use client';

import styled from 'styled-components';
import { color, layer, rem } from '@/theme';

/** A row of rounded buttons. `aria-pressed` marks the chosen ones. */
export const Pills = styled.div<{ $size?: number; $chosen?: 'white' | 'dark' }>`
  display: flex;
  flex-wrap: wrap;
  gap: 8px;

  button {
    min-height: 46px;
    padding: 0 16px;
    border-radius: 23px;
    background: ${layer.fill};
    font-size: ${({ $size = 16 }) => rem($size)};
    font-weight: 700;
    transition: background-color 0.2s;
  }
  button[aria-pressed='true'] {
    background: ${({ $chosen = 'white' }) => ($chosen === 'dark' ? color.money : color.white)};
    color: ${({ $chosen = 'white' }) => ($chosen === 'dark' ? color.ink : color.ink)};
  }

  :root[data-contrast] & button { box-shadow: inset 0 0 0 1.5px ${layer.line}; }
`;
