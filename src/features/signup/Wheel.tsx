'use client';

import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import styled from 'styled-components';
import { prefersReducedMotion } from '@/lib/reducedMotion';
import { color, rem } from '@/theme';

/** Each item sits 25 degrees round a drum of this radius, so one step is about 50px of finger travel. */
const radius = 128;
const step = 50;

const Drum = styled.div`
  position: relative;
  height: 100%;
  perspective: 620px;
  cursor: grab;
  touch-action: none;
  user-select: none;

  &:active { cursor: grabbing; }
  &:focus-visible { outline-offset: -2px; }
`;

const Axle = styled.div`
  position: absolute;
  inset: 0;
  transform-style: preserve-3d;
  transform: translateZ(${-radius}px);
`;

const Item = styled.div<{ $near: boolean }>`
  position: absolute;
  left: 0;
  right: 0;
  top: calc(50% - 28px);
  display: flex;
  align-items: center;
  justify-content: center;
  height: 56px;
  color: ${({ $near }) => ($near ? color.white : color.edge)};
  font-size: min(${rem(32)}, 8.2vw);
  font-weight: ${({ $near }) => ($near ? 700 : 300)};
  letter-spacing: -0.02em;
  backface-visibility: hidden;
`;

type Props = {
  label: string;
  count: number;
  /** Counts from 0. */
  value: number;
  text: (i: number) => string;
  onChange: (value: number) => void;
};

/** A 3D wheel to spin with a finger, a mouse wheel or the arrow keys. */
export function Wheel({ label, count, value, text, onChange }: Props) {
  const [turn, setTurn] = useState(value);
  const now = useRef(value);
  /** Where the wheel is heading, so quick presses add up while it's still turning. */
  const goal = useRef(value);
  const frame = useRef(0);
  const held = useRef<{ y: number; from: number; moved: boolean } | null>(null);
  const drum = useRef<HTMLDivElement>(null);

  const clamp = (v: number) => Math.max(0, Math.min(count - 1, v));
  const show = (v: number) => {
    now.current = v;
    setTurn(v);
  };

  const settle = (to: number) => {
    cancelAnimationFrame(frame.current);
    const from = now.current;
    const end = clamp(Math.round(to));
    goal.current = end;
    onChange(end);
    if (prefersReducedMotion()) return show(end);
    const started = performance.now();
    const run = (time: number) => {
      const t = Math.min(1, Math.max(0, (time - started) / 260));
      show(t < 1 ? from + (end - from) * (1 - (1 - t) ** 3) : end);
      if (t < 1) frame.current = requestAnimationFrame(run);
    };
    frame.current = requestAnimationFrame(run);
  };

  // React listens for the mouse wheel passively, which would scroll the page as well.
  const latest = useRef(settle);
  useEffect(() => {
    latest.current = settle;
  });
  useEffect(() => {
    const box = drum.current;
    if (!box) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      latest.current(goal.current + Math.sign(e.deltaY));
    };
    box.addEventListener('wheel', onWheel, { passive: false });
    return () => {
      box.removeEventListener('wheel', onWheel);
      cancelAnimationFrame(frame.current);
    };
  }, []);

  const down = (e: PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    cancelAnimationFrame(frame.current);
    held.current = { y: e.clientY, from: now.current, moved: false };
    e.currentTarget.setPointerCapture(e.pointerId);
  };
  const move = (e: PointerEvent) => {
    const grip = held.current;
    if (!grip) return;
    const distance = e.clientY - grip.y;
    if (Math.abs(distance) > 4) grip.moved = true;
    if (grip.moved) show(clamp(grip.from - distance / step));
  };
  const up = (e: PointerEvent<HTMLDivElement>) => {
    const grip = held.current;
    if (!grip) return;
    held.current = null;
    if (grip.moved) return settle(now.current);
    // A tap picks whatever was tapped, above or below the middle.
    const box = e.currentTarget.getBoundingClientRect();
    settle(now.current + Math.round((grip.y - box.top - box.height / 2) / step));
  };
  const key = (e: KeyboardEvent) => {
    const by = { ArrowDown: 1, ArrowUp: -1, PageDown: 5, PageUp: -5 }[e.key];
    if (!by) return;
    e.preventDefault();
    settle(goal.current + by);
  };

  // February has fewer days than the wheel may be showing.
  const at = clamp(turn);
  const middle = Math.round(at);
  const first = Math.max(0, middle - 3);
  const shown = Array.from({ length: Math.min(count - 1, middle + 3) - first + 1 }, (_, i) => first + i);

  return (
    <Drum
      ref={drum}
      role="slider"
      tabIndex={0}
      aria-label={label}
      aria-orientation="vertical"
      aria-valuemin={1}
      aria-valuemax={count}
      aria-valuenow={value + 1}
      aria-valuetext={text(value)}
      onPointerDown={down}
      onPointerMove={move}
      onPointerUp={up}
      onPointerCancel={up}
      onKeyDown={key}
    >
      <Axle>
        {shown.map((i) => (
          <Item key={i} $near={Math.abs(i - at) < 0.5} style={{ transform: `rotateX(${((at - i) * 25).toFixed(1)}deg) translateZ(${radius}px)` }}>
            {text(i)}
          </Item>
        ))}
      </Axle>
    </Drum>
  );
}
