'use client';

import Link from 'next/link';
import styled from 'styled-components';
import { Icon } from './Icon';

const Round = styled(Link)`
  display: flex;
  align-items: center;
  justify-content: center;
  width: 44px;
  height: 44px;
  margin-left: -10px;
  border-radius: 50%;
`;

export function BackLink({ href, label = 'Back' }: { href: string; label?: string }) {
  return (
    <Round href={href} aria-label={label}>
      <Icon name="back" size={20} />
    </Round>
  );
}
