'use client';

import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent, type ReactNode } from 'react';
import styled from 'styled-components';
import { color, rem } from '@/theme';

const Hold = styled.button`
  position: relative;
  flex: none;
  width: 100%;
  min-height: 58px;
  overflow: hidden;
  border-radius: 29px;
  background: rgba(255, 120, 150, 0.14);
  box-shadow: inset 0 0 0 1.5px ${color.wrong};
  font-size: ${rem(18)};
  font-weight: 700;
  touch-action: none;
  user-select: none;
  -webkit-user-select: none;
  -webkit-touch-callout: none;

  :root[data-contrast] & { background: #000; }

  span:first-child { position: absolute; inset: 0 auto 0 0; background: #A83240; }
  span:last-child { position: relative; color: ${color.white}; }
`;

const holdFor = 1800;

type Props = { onHeld: () => void; onProgress: (share: number) => void; children: ReactNode };

/** For things nobody should do by accident. It only counts once it's been held all the way. */
export function HoldButton({ onHeld, onProgress, children }: Props) {
  const [share, setShare] = useState(0);
  const frame = useRef(0);
  const holding = useRef(false);

  useEffect(() => () => cancelAnimationFrame(frame.current), []);

  const show = (n: number) => {
    setShare(n);
    onProgress(n);
  };

  const start = () => {
    if (holding.current) return;
    holding.current = true;
    const began = performance.now();
    const run = () => {
      const done = Math.min(1, (performance.now() - began) / holdFor);
      if (done < 1) {
        show(done);
        frame.current = requestAnimationFrame(run);
        return;
      }
      holding.current = false;
      show(0);
      onHeld();
    };
    run();
  };

  const stop = () => {
    if (!holding.current) return;
    holding.current = false;
    cancelAnimationFrame(frame.current);
    show(0);
  };

  return (
    <Hold
      type="button"
      onPointerDown={(e: PointerEvent<HTMLButtonElement>) => {
        e.currentTarget.setPointerCapture(e.pointerId);
        start();
      }}
      onPointerUp={stop}
      onPointerCancel={stop}
      onContextMenu={(e) => e.preventDefault()}
      onKeyDown={(e: KeyboardEvent) => {
        if (e.key !== ' ' && e.key !== 'Enter') return;
        e.preventDefault();
        if (!e.repeat) start();
      }}
      onKeyUp={stop}
      onBlur={stop}
    >
      <span style={{ width: `${share * 100}%` }} />
      <span>{children}</span>
    </Hold>
  );
}
