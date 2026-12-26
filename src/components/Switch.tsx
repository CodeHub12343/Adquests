'use client';

import type { ReactNode } from 'react';
import styled from 'styled-components';
import { color, fit, layer } from '@/theme';

const Row = styled.button<{ $height: number }>`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  width: 100%;
  min-height: ${({ $height }) => fit(Math.max(46, $height - 12), $height)};
  text-align: left;
`;

const Track = styled.span<{ $on: boolean }>`
  position: relative;
  flex: none;
  width: 60px;
  height: 34px;
  border-radius: 17px;
  background: ${({ $on }) => ($on ? color.switchOn : layer.well)};
  box-shadow: inset 0 0 0 1.5px ${({ $on }) => ($on ? color.money : color.edge)};
  transition: background-color 0.2s;

  span {
    position: absolute;
    left: 4px;
    top: 4px;
    width: 26px;
    height: 26px;
    border-radius: 13px;
    background: ${color.white};
    transform: translateX(${({ $on }) => ($on ? 26 : 0)}px);
    transition: transform 0.22s cubic-bezier(0.3, 1.5, 0.5, 1);
  }
`;

type Props = { on: boolean; onChange: (on: boolean) => void; height?: number; children: ReactNode };

export function Switch({ on, onChange, height = 56, children }: Props) {
  return (
    <Row type="button" role="switch" aria-checked={on} $height={height} onClick={() => onChange(!on)}>
      <span>{children}</span>
      <Track $on={on}>
        <span />
      </Track>
    </Row>
  );
}
