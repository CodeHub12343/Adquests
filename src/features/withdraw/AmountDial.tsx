'use client';

import { useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import styled from 'styled-components';
import { formatMoney, shortMoney, type Cents } from '@/lib/money';
import { color } from '@/theme';
import { nudge, snap, stepFor, within } from './dial';

/** Pixels between two marks. */
const gap = 16;
/** Enough marks to fill half the dial. */
const half = 14;

const Area = styled.div`
  position: relative;
  flex: none;
  height: 112px;
  margin: 0 -22px;
`;

const Dial = styled.div`
  position: absolute;
  inset: 4px 0 0;
  overflow: hidden;
  border-radius: 24px;
  cursor: grab;
  touch-action: pan-y;
  user-select: none;

  &:active { cursor: grabbing; }
  &:focus-visible { outline-offset: -2px; }

  svg {
    position: absolute;
    left: 50%;
    top: 0;
    margin-left: -195px;
  }
  path { stroke: ${color.edge}; stroke-width: 2; stroke-linecap: round; }
  path[data-big] { stroke: ${color.white}; stroke-width: 3; }
  text { fill: ${color.textDim}; font-size: 15px; font-weight: 600; text-anchor: middle; }
`;

const Pointer = styled.svg`
  position: absolute;
  left: 50%;
  top: 0;
  margin-left: -11px;
  overflow: visible;
  pointer-events: none;
  stroke: ${color.money};
  stroke-linecap: round;
  stroke-linejoin: round;
`;

type Props = { value: Cents; least: Cents; most: Cents; onTurn: (value: Cents) => void; onSettle: (value: Cents) => void };

/** A dial that turns under a fixed pointer. Drag it, or use the arrow keys. */
export function AmountDial({ value, least, most, onTurn, onSettle }: Props) {
  /** Where the dial is while a finger holds it, between two marks. */
  const [held, setHeld] = useState<number | null>(null);
  const grab = useRef<{ x: number; value: number } | null>(null);

  const step = stepFor(least, most);
  const at = held ?? value;
  const place = (v: number) => 195 + ((v - at) / step) * gap;

  const first = Math.max(0, Math.floor((at - least) / step) - half);
  const marks = Array.from({ length: half * 2 + 1 }, (_, i) => first + i)
    .filter((n) => least + n * step < most)
    .map((n) => ({ value: least + n * step, big: n % 4 === 0, name: n % 4 === 0 }));
  if (place(most) < 420) marks.push({ value: most, big: true, name: false });

  const down = (e: PointerEvent<HTMLDivElement>) => {
    grab.current = { x: e.clientX, value: at };
    e.currentTarget.setPointerCapture(e.pointerId);
  };
  const move = (e: PointerEvent) => {
    if (!grab.current) return;
    const next = within(grab.current.value - ((e.clientX - grab.current.x) / gap) * step, least, most);
    setHeld(next);
    onTurn(snap(next, least, most));
  };
  const up = () => {
    if (!grab.current) return;
    grab.current = null;
    if (held !== null) onSettle(snap(held, least, most));
    setHeld(null);
  };
  const press = (e: KeyboardEvent) => {
    const to = {
      ArrowRight: () => nudge(value, 1, least, most),
      ArrowUp: () => nudge(value, 1, least, most),
      ArrowLeft: () => nudge(value, -1, least, most),
      ArrowDown: () => nudge(value, -1, least, most),
      Home: () => least,
      End: () => most,
    }[e.key];
    if (!to) return;
    e.preventDefault();
    onSettle(to());
  };

  return (
    <Area>
      <Dial
        role="slider"
        tabIndex={0}
        aria-label="Amount to take out"
        aria-valuemin={least / 100}
        aria-valuemax={most / 100}
        aria-valuenow={value / 100}
        aria-valuetext={formatMoney(value)}
        onPointerDown={down}
        onPointerMove={move}
        onPointerUp={up}
        onPointerCancel={up}
        onKeyDown={press}
      >
        <svg width="390" height="104" viewBox="0 0 390 104" fill="none" aria-hidden="true">
          {marks.map((m) => {
            const x = place(m.value);
            const y = 22 + ((x - 195) / 195) ** 2 * 22;
            return (
              <g key={m.value} transform={`translate(${x.toFixed(1)} ${y.toFixed(1)})`}>
                <path d={`M0 0 v${m.big ? 32 : 18}`} data-big={m.big || undefined} />
                {m.name && <text y="54">{shortMoney(m.value)}</text>}
              </g>
            );
          })}
        </svg>
      </Dial>
      <Pointer width="22" height="66" viewBox="0 0 22 66" aria-hidden="true">
        <path d="M11 16 V62" strokeWidth="4" />
        <path d="M4 4 H18 L11 13 Z" fill={color.money} strokeWidth="3" />
      </Pointer>
    </Area>
  );
}
