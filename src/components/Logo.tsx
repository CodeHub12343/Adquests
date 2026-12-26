'use client';

import styled from 'styled-components';
import { brandParts } from '@/lib/brand';
import { color, rem } from '@/theme';

const Mark = styled.span<{ $size: number }>`
  font-size: ${({ $size }) => rem($size)};
  font-weight: 800;
  font-style: italic;
  letter-spacing: -0.01em;

  span { color: ${color.sky}; }
`;

export function Logo({ size = 20 }: { size?: number }) {
  return (
    <Mark $size={size}>
      {brandParts[0]}
    <span>{brandParts[1]}</span>
    </Mark>
  );
}
