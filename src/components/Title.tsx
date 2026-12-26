'use client';

import styled from 'styled-components';
import { rem } from '@/theme';

/** The app's headline: thin letters, with the part that matters in heavy italic. */
export const Title = styled.h1<{ $size?: number }>`
  font-size: ${({ $size = 40 }) => `clamp(${rem($size * 0.82)}, ${($size / 3.9).toFixed(2)}vw, ${rem($size)})`};
  font-weight: 300;
  line-height: 1.08;
  letter-spacing: -0.03em;

  b { font-weight: 800; font-style: italic; }
`;
