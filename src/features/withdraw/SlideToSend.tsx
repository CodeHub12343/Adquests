'use client';

import { useEffect, useRef, type MouseEvent, type PointerEvent } from 'react';
import styled, { css, keyframes } from 'styled-components';
import { prefersReducedMotion } from '@/lib/reducedMotion';
import { color, layer, rem } from '@/theme';

/** The space the round handle takes up, with its margins. */
const handle = 72;
/** Letting go past here sends it. Before here it slides back. */
const enough = 0.85;

const beckon = keyframes`0%, 100% { transform: none; } 50% { transform: translateX(9px); }`;

const Track = styled.div`
  position: relative;
  flex: none;
  height: ${handle}px;
  overflow: hidden;
  border-radius: ${handle / 2}px;
  background: ${layer.well};
  box-shadow: inset 0 0 0 1.5px ${layer.line};
`;

const Fill = styled.div`
  position: absolute;
  inset: 0 auto 0 0;
  border-radius: ${handle / 2}px;
  background: ${color.money};
`;

const Label = styled.div`
  position: absolute;
  inset: 0 16px 0 76px;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: ${rem(19)};
  font-weight: 700;
  pointer-events: none;
`;

const Grip = styled.button<{ $waiting: boolean }>`
  position: absolute;
  top: 6px;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 60px;
  height: 60px;
  border-radius: 50%;
  background: ${color.white};
  cursor: grab;
  touch-action: none;

  &:active { cursor: grabbing; }

  svg {
    fill: none;
    stroke: ${color.switchOn};
    stroke-width: 4;
    stroke-linecap: round;
    stroke-linejoin: round;
    ${({ $waiting }) =>
      $waiting &&
      css`
        animation: ${beckon} 1.6s ease-in-out infinite;
      `}
  }
`;

type Props = {
  /** Read out in place of the slide, for keyboards and screen readers. */
  label: string;
  /** How far it's slid, from 0 to 1. */
  at: number;
  onMove: (at: number) => void;
  /** Answers whether it was sent, so the slider can come back if it wasn't. */
  onSend: () => Promise<boolean>;
};

/** Slide all the way to send. A keyboard or screen reader can press it like a button instead. */
export function SlideToSend({ label, at, onMove, onSend }: Props) {
  const track = useRef<HTMLDivElement>(null);
  const grab = useRef<number | null>(null);
  const frame = useRef(0);
  const sending = useRef(false);

  useEffect(() => () => cancelAnimationFrame(frame.current), []);

  const glide = (to: 0 | 1, from = at) => {
    cancelAnimationFrame(frame.current);
    if (prefersReducedMotion()) {
      onMove(to);
      return;
    }
    const start = performance.now();
    const run = (time: number) => {
      const passed = Math.min(1, Math.max(0, (time - start) / 320));
      onMove(from + (to - from) * (1 - (1 - passed) ** 3));
      if (passed < 1) frame.current = requestAnimationFrame(run);
    };
    frame.current = requestAnimationFrame(run);
  };

  const send = async () => {
    if (sending.current) return;
    sending.current = true;
    // Sent the moment it's let go. The rest of the slide is only for show, so nothing can interrupt the money.
    glide(1);
    if (await onSend()) return;
    sending.current = false;
    glide(0, 1);
  };

  const down = (e: PointerEvent<HTMLButtonElement>) => {
    if (sending.current) return;
    cancelAnimationFrame(frame.current);
    grab.current = e.clientX - at * distance();
    e.currentTarget.setPointerCapture(e.pointerId);
  };
  const distance = () => (track.current?.clientWidth ?? handle * 2) - handle;
  const move = (e: PointerEvent) => {
    if (grab.current !== null) onMove(Math.min(1, Math.max(0, (e.clientX - grab.current) / distance())));
  };
  const up = (e: PointerEvent) => {
    if (grab.current === null) return;
    grab.current = null;
    if (e.type === 'pointerup' && at > enough) void send();
    else glide(0);
  };
  /** Keys and screen readers click without a pointer. A real tap has to slide. */
  const press = (e: MouseEvent) => e.detail === 0 && void send();

  const travelled = `(100% - ${handle}px) * ${at.toFixed(4)}`;
  return (
    <Track ref={track}>
      <Fill style={{ width: `calc(${handle}px + ${travelled})` }} />
      <Label style={{ opacity: Math.max(0, 1 - at * 2.4) }} aria-hidden="true">
        Slide to send it
      </Label>
      <Grip type="button" aria-label={label} $waiting={at === 0} style={{ left: `calc(6px + ${travelled})` }} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} onClick={press}>
        <svg width="28" height="28" viewBox="0 0 28 28" aria-hidden="true">
          <path d="M6 6 L14 14 L6 22 M14 6 L22 14 L14 22" />
        </svg>
      </Grip>
    </Track>
  );
}
