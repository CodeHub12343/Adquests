'use client';

import type { CSSProperties } from 'react';
import styled, { css } from 'styled-components';
import { Art, type ArtName } from '@/components/Art';
import { Button, ButtonLink } from '@/components/Button';
import { color, motion, rem } from '@/theme';
import { narrow, type, wide } from './size';

export const line = 'rgba(255, 255, 255, 0.2)';

/** Keeps content in the middle of wide windows. */
export const Inside = styled.div<{ $top?: string }>`
  position: relative;
  max-width: 1368px;
  margin: 0 auto;
  padding: ${({ $top = '0' }) => $top} ${wide(22, 5, 64)} 0;
`;

export const Section = styled(Inside).attrs({ as: 'section' })``;

const heading = css`
  font-weight: 200;
  text-wrap: balance;

  b { font-weight: 800; font-style: italic; }
`;

export const Headline = styled.h1`
  ${heading}
  font-size: ${type(46, 7.7, 118)};
  line-height: 0.95;
  letter-spacing: -0.045em;
`;

export const Heading = styled.h2`
  ${heading}
  font-size: ${type(38, 5.2, 80)};
  line-height: 0.98;
  letter-spacing: -0.04em;
`;

export const Lead = styled.p`
  color: ${color.textSoft};
  font-size: ${type(18, 1.6, 23)};
  line-height: 1.45;
  text-wrap: pretty;
`;

/** Bigger, lighter reading text for one important paragraph. */
export const Statement = styled.p`
  font-size: ${type(22, 2.1, 30)};
  font-weight: 300;
  line-height: 1.4;
`;

export const Small = styled.p`
  color: ${color.textDim};
  font-size: ${rem(16)};
`;

export const Two = styled.div<{ $top?: boolean }>`
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: ${wide(32, 5, 80)};
  align-items: ${({ $top }) => ($top ? 'start' : 'center')};

  ${narrow} { grid-template-columns: minmax(0, 1fr); }
`;

/** A big rounded block of colour. */
export const Panel = styled.div<{ $fill: string; $edge?: boolean }>`
  border-radius: ${wide(34, 4.6, 64)};
  background: ${({ $fill }) => $fill};
  ${({ $edge }) => $edge && 'box-shadow: inset 0 0 0 1.5px rgba(255, 255, 255, 0.25);'}

  :root[data-contrast] & {
    background: #000;
    box-shadow: inset 0 0 0 1.5px #fff;
  }
`;

export const Actions = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 16px;
`;

type Tone = 'primary' | 'glass' | 'white';
const sizes = { primary: { $height: 62, $size: 20 }, glass: { $height: 58, $size: 18 }, white: { $height: 60, $size: 19 } } as const;
const roomy = ({ $tone = 'primary' }: { $tone?: Tone }) => ({ ...sizes[$tone], $tone, $wide: false });

export const BigLink = styled(ButtonLink).attrs<{ $tone?: Tone }>(roomy)`
  display: inline-flex;
  padding: 0 ${({ $tone }) => ($tone === 'primary' ? 36 : 30)}px;
`;

export const BigButton = styled(Button).attrs<{ $tone?: Tone }>(roomy)`
  display: inline-flex;
  padding: 0 ${({ $tone }) => ($tone === 'primary' ? 36 : 30)}px;
`;

/** Text that acts as a button or link, inside a sentence or under a form. */
export const inlineLink = css`
  display: inline-flex;
  align-items: center;
  min-height: 48px;
  color: ${color.white};
  font-weight: 700;
  text-decoration: underline;
  text-underline-offset: 5px;
`;

/** Rounded choices. `aria-pressed` marks the chosen one. */
export const Choices = styled.div<{ $chosen?: 'white' | 'dark'; $height?: number; $size?: number; $pad?: string; $gap?: number }>`
  display: flex;
  flex-wrap: wrap;
  gap: ${({ $gap = 12 }) => $gap}px;

  button {
    min-height: ${({ $height = 54 }) => $height}px;
    padding: 0 ${({ $pad = '26px' }) => $pad};
    border-radius: 999px;
    background: ${({ $chosen }) => ($chosen === 'dark' ? 'rgba(0, 0, 0, 0.3)' : 'rgba(255, 255, 255, 0.14)')};
    font-size: ${({ $size = 19 }) => rem($size)};
    font-weight: 700;
    transition: background-color 0.2s, color 0.2s;
  }
  button:hover { filter: brightness(1.15); }
  button[aria-pressed='true'] {
    background: ${({ $chosen = 'white' }) => ($chosen === 'dark' ? color.money : color.white)};
    color: ${({ $chosen = 'white' }) => ($chosen === 'dark' ? color.ink : color.ink)};
  }

  :root[data-contrast] & button { box-shadow: inset 0 0 0 1.5px #fff; }
`;

/** Two choices in one rounded track. */
export const Toggle = styled.div<{ $height?: number }>`
  display: inline-flex;
  padding: 6px;
  border-radius: 40px;
  background: rgba(255, 255, 255, 0.12);

  button {
    min-height: ${({ $height = 54 }) => $height}px;
    padding: 0 ${wide(16, 2, 26)};
    border-radius: 34px;
    font-size: ${rem(18)};
    font-weight: 700;
    transition: background-color 0.2s, color 0.2s;
  }
  button[aria-pressed='true'] { background: ${color.white}; color: ${color.ink}; }

  :root[data-contrast] & { background: #000; box-shadow: inset 0 0 0 1.5px #fff; }
`;

export const field = css`
  display: block;
  width: 100%;
  border: 0;
  background: ${color.white};
  color: ${color.ink};
  font-weight: 600;

  &::placeholder { color: #5C7168; opacity: 1; }
`;

export const Range = styled.input.attrs({ type: 'range' })`
  --done: linear-gradient(90deg, ${color.money}, ${color.money}) 0 / var(--at) 100% no-repeat, ${color.trackIcon};
  display: block;
  width: 100%;
  height: 44px;
  margin: 0;
  appearance: none;
  background: none;
  cursor: grab;

  &:active { cursor: grabbing; }
  &::-webkit-slider-runnable-track { height: 12px; border-radius: 6px; background: var(--done); }
  &::-moz-range-track { height: 12px; border-radius: 6px; background: var(--done); }
  &::-webkit-slider-thumb {
    width: 40px;
    height: 40px;
    margin-top: -14px;
    border: 0;
    border-radius: 50%;
    appearance: none;
    background: ${color.white};
  }
  &::-moz-range-thumb {
    width: 40px;
    height: 40px;
    border: 0;
    border-radius: 50%;
    background: ${color.white};
  }
`;

const Drifts = styled(Art)<{ $seconds: number }>`
  max-width: 100%;
  animation: ${motion.bobTilt} ${({ $seconds }) => $seconds}s ease-in-out infinite;
`;

type FloatingProps = {
  name: ArtName;
  /** The widest it gets, in pixels. */
  width: number;
  /** How it shrinks, as a CSS length. */
  size?: string;
  seconds?: number;
  alt?: string;
  preload?: boolean;
  className?: string;
  style?: CSSProperties;
};

/** 3D artwork that floats gently. */
export function Floating({ name, width, size = `min(${width}px, 100%)`, seconds = 6, alt = '', style, ...rest }: FloatingProps) {
  return <Drifts name={name} alt={alt} width={width} $seconds={seconds} style={{ width: size, height: 'auto', ...style }} {...rest} />;
}

const Turning = styled(Art)`
  position: absolute;
  left: 50%;
  top: 50%;
  max-width: none;
  translate: -50% -50%;
  animation: ${motion.spin} 240s linear infinite;
`;

/** The turning planet behind something. `height` is a CSS length, or a share of its positioned parent. */
export function PlanetBehind({ height, preload }: { height: string; preload?: boolean }) {
  return <Turning name="planetBig" alt="" width={740} preload={preload} style={{ width: 'auto', height }} />;
}
