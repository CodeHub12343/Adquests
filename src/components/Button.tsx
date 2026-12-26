'use client';

import Link from 'next/link';
import styled, { css } from 'styled-components';
import { color, layer, rem } from '@/theme';

type Look = {
  /** primary: the one main action. white: a clear second. glass: a choice. quiet: text only. waiting: the main action before it's ready; it still answers a tap. */
  $tone?: 'primary' | 'white' | 'glass' | 'quiet' | 'waiting';
  $height?: number;
  $size?: number;
  $wide?: boolean;
};

const tones = {
  primary: css`
    background: ${color.money};
    color: ${color.ink};
  `,
  white: css`
    background: ${color.white};
    color: ${color.ink};
  `,
  glass: css`
    background: ${layer.fill};
    color: ${color.white};
    box-shadow: inset 0 0 0 1.5px ${layer.line};
  `,
  waiting: css`
    background: ${layer.fill};
    color: ${color.textDim};
  `,
  quiet: css`
    background: none;
    color: ${color.textDim};
  `,
};

const look = css<Look>`
  display: flex;
  align-items: center;
  justify-content: center;
  width: ${({ $wide = true }) => ($wide ? '100%' : 'auto')};
  min-height: ${({ $height = 58 }) => $height}px;
  padding: 0 16px;
  border-radius: 999px;
  font-size: ${({ $size = 19 }) => rem($size)};
  font-weight: ${({ $tone = 'primary' }) => ($tone === 'glass' || $tone === 'quiet' ? 600 : 700)};
  text-align: center;
  transition: transform 0.15s, filter 0.2s, background-color 0.2s, box-shadow 0.2s;
  ${({ $tone = 'primary' }) => tones[$tone]}

  &:hover { filter: brightness(1.1); }
  &:active { transform: scale(0.97); }
`;

export const Button = styled.button.attrs<Look>(({ type }) => ({ type: type ?? 'button' }))<Look>`
  ${look}
`;

export const ButtonLink = styled(Link)<Look>`
  ${look}
`;
