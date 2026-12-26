'use client';

import { useEffect, useRef, useState, type CSSProperties, type MouseEvent, type PointerEvent } from 'react';
import styled from 'styled-components';
import { Art, type ArtName } from '@/components/Art';
import { prefersReducedMotion } from '@/lib/reducedMotion';
import { useComfort } from '../comfort/useComfort';
import type { Screen } from './phone';
import type { Stage } from './stage';
import { keyboardTricks, shapes, type Framing, type Mood, type Trick } from './types';

const Holder = styled.button`
  position: relative;
  display: block;
  flex: none;
  max-width: 100%;
  border-radius: 28px;
  cursor: grab;
  /* Sideways turns the robot. Up and down still scrolls the page. */
  touch-action: pan-y;
  user-select: none;
  -webkit-user-select: none;

  &:active { cursor: grabbing; }
  img, canvas { position: absolute; inset: 0; pointer-events: none; }
  && img, && canvas { width: 100% !important; height: 100% !important; }
  &[data-live] img { visibility: hidden; }
  &:not([data-live]) canvas { visibility: hidden; }
`;

/** A picture of the same pose, shown until the live robot is ready and wherever 3D isn't available. */
const stillFor = (framing: Framing, mood: Mood): ArtName => {
  if (framing === 'phone') return 'watching';
  if (framing === 'full') return mood === 'wave' ? 'wave' : 'robot';
  if (mood === 'happy') return 'smile';
  return mood === 'listening' ? 'headOpen' : 'head';
};

const speakingSeconds = (text: string) => Math.min(5, 0.9 + text.length * 0.042);

type Props = {
  mood?: Mood;
  framing?: Framing;
  /** The widest it gets, in pixels. `style` can make it smaller. */
  width: number;
  /** What it's saying. Its mouth moves for a moment each time this changes. */
  says?: string;
  /** Waves hello as soon as it appears. */
  greets?: boolean;
  /** Which way it stands, in radians. */
  facing?: number;
  /** What's on its phone, with the 'phone' framing. */
  screen?: Screen;
  /** Someone tapped the phone. */
  onPhone?: () => void;
  /** Does this once, each time `turn` changes. */
  trick?: { name: Trick; turn: number };
  label?: string;
  preload?: boolean;
  className?: string;
  style?: CSSProperties;
};

/** The live 3D robot. It watches the pointer, turns when it's dragged and reacts to where it's tapped. */
export function Robot({ mood = 'idle', framing = 'full', width, says, greets = false, facing = 0, screen, onPhone, trick, label = 'The robot. Press it to play', preload, className, style }: Props) {
  const holder = useRef<HTMLButtonElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const stage = useRef<Stage | null>(null);
  const drag = useRef<{ x: number; moved: boolean } | null>(null);
  const presses = useRef(0);
  const [live, setLive] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  /** Goes up each time it's switched off for being far away, so it comes back on a new canvas. */
  const [round, setRound] = useState(0);
  const { calm } = useComfort();

  const now: Mood = speaking ? 'talking' : mood;
  const wanted = useRef({ mood: now, facing, greets, screen, onPhone });
  useEffect(() => {
    wanted.current = { mood: now, facing, greets, screen, onPhone };
    stage.current?.set({ mood: now, facing, screen });
  }, [now, facing, greets, screen, onPhone]);

  const played = useRef(trick?.turn);
  useEffect(() => {
    if (!trick || trick.turn === played.current) return;
    played.current = trick.turn;
    stage.current?.play(trick.name);
  }, [trick]);

  const firstWords = useRef(says);
  useEffect(() => {
    if (!says || says === firstWords.current) return;
    firstWords.current = undefined;
    setSpeaking(true);
    const timer = setTimeout(() => setSpeaking(false), speakingSeconds(says) * 1000);
    return () => clearTimeout(timer);
  }, [says]);

  useEffect(() => {
    const box = holder.current;
    const surface = canvas.current;
    if (!box || !surface) return;
    const quiet = matchMedia('(prefers-reduced-motion: reduce)');
    let gone = false;
    let near = false;
    let asked = false;

    const move = () => stage.current?.run(near && !document.hidden && !prefersReducedMotion());
    const settle = () => {
      stage.current?.set({ calm: prefersReducedMotion() });
      move();
    };
    const load = async () => {
      asked = true;
      try {
        const { createStage } = await import('./stage');
        if (gone) return;
        stage.current = createStage(surface, { framing, mood: wanted.current.mood, facing: wanted.current.facing, screen: wanted.current.screen, onPhone: () => wanted.current.onPhone?.(), calm: prefersReducedMotion() });
        setLive(true);
        if (wanted.current.greets) stage.current.play('hello');
        move();
      } catch {
        // No 3D on this device. The still picture stays.
      }
    };

    const seen = new IntersectionObserver(([entry]) => {
      near = entry?.isIntersecting ?? false;
      if (near && !asked) void load();
      move();
    }, { rootMargin: '120px' });
    // Browsers only allow so many 3D pictures at once, so it lets go of its own when it's well out of sight.
    const far = new IntersectionObserver(([entry]) => {
      if (!entry?.isIntersecting && stage.current) setRound((n) => n + 1);
    }, { rootMargin: '150% 0px' });
    const sized = new ResizeObserver(() => stage.current?.resize());
    const look = (e: globalThis.PointerEvent) => {
      if (!near || prefersReducedMotion()) return;
      const at = box.getBoundingClientRect();
      stage.current?.look((e.clientX - at.left - at.width / 2) / (innerWidth * 0.42), (e.clientY - at.top - at.height * 0.35) / (innerHeight * 0.45));
    };
    const lookAhead = () => stage.current?.look(0, 0);
    const lift = (e: globalThis.PointerEvent) => e.pointerType !== 'mouse' && lookAhead();

    seen.observe(box);
    far.observe(box);
    sized.observe(box);
    addEventListener('pointermove', look, { passive: true });
    addEventListener('pointerup', lift);
    addEventListener('pointercancel', lift);
    document.documentElement.addEventListener('pointerleave', lookAhead);
    document.addEventListener('visibilitychange', move);
    quiet.addEventListener('change', settle);
    return () => {
      gone = true;
      seen.disconnect();
      far.disconnect();
      sized.disconnect();
      removeEventListener('pointermove', look);
      removeEventListener('pointerup', lift);
      removeEventListener('pointercancel', lift);
      document.documentElement.removeEventListener('pointerleave', lookAhead);
      document.removeEventListener('visibilitychange', move);
      quiet.removeEventListener('change', settle);
      stage.current?.destroy();
      stage.current = null;
      setLive(false);
    };
    // A canvas can only be set up once, so a different framing gets a new canvas (see `key` below).
  }, [framing, calm, round]);

  const grab = (e: PointerEvent<HTMLButtonElement>) => {
    drag.current = { x: e.clientX, moved: false };
    e.currentTarget.setPointerCapture(e.pointerId);
  };
  const turn = (e: PointerEvent<HTMLButtonElement>) => {
    const from = drag.current;
    if (!from) return;
    const by = e.clientX - from.x;
    if (!from.moved && Math.abs(by) < 6) return;
    drag.current = { x: e.clientX, moved: true };
    stage.current?.turn((by / e.currentTarget.clientWidth) * 4.2);
  };
  const press = (e: MouseEvent<HTMLButtonElement>) => {
    const dragged = drag.current?.moved;
    drag.current = null;
    if (dragged) return;
    if (e.detail === 0) {
      stage.current?.play(keyboardTricks[presses.current++ % keyboardTricks.length]!);
      return;
    }
    const at = e.currentTarget.getBoundingClientRect();
    stage.current?.tap((e.clientX - at.left) / at.width, (e.clientY - at.top) / at.height);
  };

  return (
    <Holder
      ref={holder}
      type="button"
      aria-label={label}
      data-live={live || undefined}
      className={className}
      style={{ width, aspectRatio: shapes[framing], ...style }}
      onPointerDown={grab}
      onPointerMove={turn}
      onPointerCancel={() => (drag.current = null)}
      onClick={press}
    >
      <Art name={stillFor(framing, mood)} alt="" width={width} preload={preload} />
      <canvas key={`${framing}-${calm}-${round}`} ref={canvas} aria-hidden="true" />
    </Holder>
  );
}
