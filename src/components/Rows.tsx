'use client';

import Link from 'next/link';
import styled, { css } from 'styled-components';
import { color, fit, rem } from '@/theme';
import { Icon } from './Icon';

const row = css`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  width: 100%;
  min-height: ${fit(46, 52)};
  padding: 0 12px;
  border-radius: 26px;
  font-size: ${rem(18)};
  font-weight: 600;
  text-align: left;
  transition: background-color 0.2s;

  &:hover { background: rgba(255, 255, 255, 0.099); }

  span { display: flex; align-items: center; justify-content: flex-end; gap: 10px; text-align: right; color: ${color.textDim}; font-size: ${rem(15)}; font-weight: 500; }
  svg { flex: none; color: ${color.edge}; }
`;

export const RowButton = styled.button`${row}`;
const Row = styled(Link)`${row}`;

type Props = { href: string; name: string; note?: string; tone?: string; arrow?: boolean };

/** One line that leads somewhere, with a short note about what's there. */
export const RowLink = ({ href, name, note, tone, arrow = true }: Props) => (
  <Row href={href}>
    {name}
    <span style={{ color: tone }}>
      {note}
      {arrow && <Icon name="forward" size={16} />}
    </span>
  </Row>
);
