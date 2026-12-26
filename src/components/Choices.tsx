'use client';

import { useId, type ReactNode } from 'react';
import styled from 'styled-components';
import { color, layer, rem } from '@/theme';

const Group = styled.div<{ $gap: number }>`
  display: grid;
  gap: ${({ $gap }) => $gap}px;
`;

const Row = styled.label<{ $height: number; $outlined: boolean }>`
  position: relative;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  min-height: ${({ $height }) => $height}px;
  padding: 6px 16px;
  border-radius: ${({ $height }) => Math.min(26, $height / 2)}px;
  font-size: ${rem(17)};
  font-weight: 600;
  line-height: 1.2;
  cursor: pointer;
  transition: background-color 0.2s;

  &:hover { background: rgba(255, 255, 255, 0.099); }
  &:has(:checked) {
    background: ${layer.chosen};
    ${({ $outlined }) => $outlined && `box-shadow: inset 0 0 0 1.5px ${layer.line};`}
  }
  &:has(:focus-visible) { outline: 2px solid ${color.money}; outline-offset: 2px; }

  small {
    display: block;
    margin-top: 2px;
    color: ${color.textDim};
    font-size: ${rem(15)};
    font-weight: 500;
  }

  input {
    appearance: none;
    flex: none;
    width: 24px;
    height: 24px;
    margin: 0;
    border: 2px solid ${color.edge};
    border-radius: 50%;
    outline: none;
    background: ${color.deep};
    cursor: pointer;
  }
  input:checked { border: 7px solid ${color.money}; }
`;

type Choice<T> = { value: T; label: ReactNode };

type Props<T extends string> = {
  label: string;
  options: readonly Choice<T>[];
  value: T | null;
  onChange: (value: T) => void;
  height?: number;
  gap?: number;
  /** Draws a line around the chosen one. */
  outlined?: boolean;
  className?: string;
};

/** A list where one thing is chosen. Real radio buttons, so arrow keys work. */
export function Choices<T extends string>({ label, options, value, onChange, height = 50, gap = 0, outlined = false, className }: Props<T>) {
  const name = useId();
  return (
    <Group role="radiogroup" aria-label={label} $gap={gap} className={className}>
      {options.map((o) => (
        <Row key={o.value} $height={height} $outlined={outlined}>
          <span>{o.label}</span>
          <input type="radio" name={name} checked={o.value === value} onChange={() => onChange(o.value)} />
        </Row>
      ))}
    </Group>
  );
}
