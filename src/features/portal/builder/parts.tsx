'use client';

import styled, { css } from 'styled-components';
import { Choices, field } from '@/features/site/parts';
import { color, rem } from '@/theme';

export const Picks = styled(Choices).attrs({ role: 'group', $height: 50, $size: 17, $pad: '20px', $gap: 10 })``;

export const Text = styled.textarea<{ $size?: number }>`
  ${field}
  padding: 16px 22px;
  border-radius: 28px;
  font-size: ${({ $size = 18 }) => rem($size)};
  line-height: 1.35;
  resize: vertical;
`;

const arrow = `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='16' height='10' fill='none' stroke='%23071034' stroke-width='2.4' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='M2 2l6 6 6-6'/%3E%3C/svg%3E")`;

export const select = css`
  ${field}
  height: 56px;
  padding: 0 50px 0 22px;
  border-radius: 28px;
  appearance: none;
  background: #fff ${arrow} no-repeat right 22px center;
  font-size: ${rem(18)};
  text-overflow: ellipsis;
  cursor: pointer;

  option { background: #fff; color: ${color.ink}; }
`;

export const Select = styled.select`${select}`;

/** A small heading above a group of choices. */
export const Name = styled.div`
  margin: 24px 0 10px;
  font-size: ${rem(18)};
  font-weight: 700;
`;

export const Big = styled.label`
  display: block;
  font-size: ${rem(18)};
  font-weight: 700;

  > input, > textarea, > select { margin-top: 8px; }
  & + & { margin-top: 24px; }
`;

/** Colours for the four rewards, on the ring and in the list beside it. */
export const stepColors = [color.money, color.coral, color.sky, color.lilac] as const;
export const payNames = ['Watch', 'Answer', 'Rate', 'Say more'] as const;

export const Small = styled.button`
  display: inline-flex;
  align-items: center;
  min-height: 48px;
  font-weight: 700;
  text-align: left;
  text-decoration: underline;
  text-underline-offset: 5px;
`;
