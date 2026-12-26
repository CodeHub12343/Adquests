'use client';

import Link from 'next/link';
import { useEffect, useId, useRef, useState, type CSSProperties, type MouseEvent, type PointerEvent, type ReactNode } from 'react';
import styled, { css, keyframes } from 'styled-components';
import { Art, type ArtName } from '@/components/Art';
import { color, layer, rem } from '@/theme';
import { Robot } from '../robot/Robot';
import { narrow } from './size';

const ease = 'cubic-bezier(0.2, 0.9, 0.25, 1)';
const slide = 400;
/** Screens too short for everything one under another. */
export const short = '@media (max-height: 700px)';
export const sideways = '@media (max-height: 450px) and (min-width: 560px)';

/** It slides both ways where the browser can animate a closing dialog, and just appears where it can't. */
const Panel = styled.dialog`
  inset: 0 0 0 auto;
  width: min(100% - 44px, 380px);
  max-width: none;
  height: 100vh;
  height: 100dvh;
  max-height: none;
  margin: 0;
  padding: 0;
  overflow: hidden auto;
  overscroll-behavior: contain;
  /* Sideways drags it shut. Up and down still scrolls it. */
  touch-action: pan-y;
  border: 0;
  border-radius: 36px 0 0 36px;
  background: ${color.card};
  color: ${color.white};
  translate: 100%;
  transition: translate ${slide}ms ${ease}, display ${slide}ms allow-discrete, overlay ${slide}ms allow-discrete;

  ${sideways} { width: 520px; }

  &[open] { translate: var(--dragged, 0px); }
  &[data-dragging] { transition: none; }
  &::backdrop {
    background: rgba(3, 22, 17, 0);
    transition: background ${slide}ms, display ${slide}ms allow-discrete, overlay ${slide}ms allow-discrete;
  }
  &[open]::backdrop { background: rgba(3, 22, 17, 0.74); }

  @starting-style {
    &[open] { translate: 100%; }
    &[open]::backdrop { background: rgba(3, 22, 17, 0); }
  }

  :root[data-contrast] & { background: #000; box-shadow: inset 0 0 0 1.5px #fff; }
`;

const Inside = styled.div`
  display: flex;
  flex-direction: column;
  min-height: 100%;
`;

const Top = styled.div`
  display: flex;
  flex: none;
  align-items: center;
  justify-content: space-between;
  min-height: 88px;
  padding: 0 20px 0 28px;

  > a { display: block; flex: none; align-content: center; min-height: 48px; }
`;

const round = css`
  align-items: center;
  justify-content: center;
  width: 48px;
  height: 48px;
  border-radius: 50%;
  background: ${layer.fill};

  :root[data-contrast] & { box-shadow: inset 0 0 0 1.5px #fff; }
`;

/** Only shows where the page is too narrow for its normal menu. */
const Opener = styled.button`
  ${round}
  display: none;

  ${narrow} { display: flex; }
`;

const Closer = styled.button`
  ${round}
  display: flex;
`;

const arrive = keyframes`from { opacity: 0; transform: translateX(56px); } to { opacity: 1; transform: none; }`;

/** Links come in one after another. Give each a `--at` for its turn. */
export const arrives = css`
  animation: ${arrive} 0.45s ${ease} calc(0.08s + var(--at, 0) * 0.04s) backwards;
`;

/** The room that's left, with the robot standing at the bottom of it. It goes away when there isn't enough. */
const Stand = styled.div`
  position: relative;
  z-index: 1;
  display: flex;
  flex: 1 0 0;
  align-items: flex-end;
  justify-content: center;
  container-type: size;

  > * { width: min(230px, 100cqh) !important; height: min(230px, 100cqh) !important; margin-bottom: calc(min(230px, 100cqh) * -0.07); }
  @container (max-height: 119px) { > * { display: none; } }
`;

/** Always in reach: a long list scrolls behind it. */
const Foot = styled.div`
  position: sticky;
  z-index: 2;
  bottom: 0;
  padding: 20px 20px calc(20px + env(safe-area-inset-bottom));
  border-radius: 36px 0 0 0;
  background: ${color.raised};

  :root[data-contrast] & { background: #000; box-shadow: inset 0 1.5px 0 #fff; }
`;

type Props = {
  logo: ReactNode;
  /** What stays at the bottom, on its own block of colour. */
  foot: ReactNode;
  children: ReactNode;
};

/**
 * The menu button on phones, and the panel it brings in from the side. Following a link closes it.
 * So does a swipe, a tap outside, the cross or Escape.
 */
export function SideDrawer({ logo, foot, children }: Props) {
  const [open, setOpen] = useState(false);
  /** The live robot takes a moment to start, so it waits until the menu has stopped moving. Its picture stands in. */
  const [settled, setSettled] = useState(false);
  const panel = useRef<HTMLDialogElement>(null);
  const from = useRef<{ x: number; y: number } | null>(null);
  const id = useId();
  const close = () => setOpen(false);

  useEffect(() => {
    const box = panel.current;
    if (!box) return;
    if (open && !box.open) box.showModal();
    if (!open && box.open) box.close();
    if (!open) return;
    const timer = setTimeout(() => setSettled(true), slide + 150);
    return () => {
      clearTimeout(timer);
      setSettled(false);
    };
  }, [open]);

  const press = (e: MouseEvent<HTMLDialogElement>) => {
    if (e.target === e.currentTarget || (e.target as Element).closest('a')) close();
  };
  /** Dragging the robot turns the robot, not the menu. */
  const start = (e: PointerEvent<HTMLDialogElement>) => {
    if (e.pointerType !== 'mouse' && !(e.target as Element).closest('[data-keep-still]')) from.current = { x: e.clientX, y: e.clientY };
  };
  const drag = (e: PointerEvent<HTMLDialogElement>) => {
    const began = from.current;
    if (!began) return;
    const by = e.clientX - began.x;
    if (!e.currentTarget.hasAttribute('data-dragging') && (by < 8 || by < Math.abs(e.clientY - began.y))) return;
    e.currentTarget.toggleAttribute('data-dragging', true);
    e.currentTarget.style.setProperty('--dragged', `${Math.max(0, by)}px`);
  };
  const letGo = (e: PointerEvent<HTMLDialogElement>) => {
    const by = from.current ? e.clientX - from.current.x : 0;
    const dragged = e.currentTarget.hasAttribute('data-dragging');
    from.current = null;
    e.currentTarget.removeAttribute('data-dragging');
    e.currentTarget.style.removeProperty('--dragged');
    if (dragged && e.type === 'pointerup' && by > 70) close();
  };

  return (
    <>
      <Opener type="button" aria-label="Menu" aria-haspopup="dialog" aria-expanded={open} aria-controls={id} onClick={() => setOpen(true)}>
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true">
          <path d="M4 8 H20 M9 16 H20" />
        </svg>
      </Opener>
      <Panel
        ref={panel}
        id={id}
        aria-label="Menu"
        data-side-menu=""
        onClose={close}
        onClick={press}
        onPointerDown={start}
        onPointerMove={drag}
        onPointerUp={letGo}
        onPointerCancel={letGo}
      >
        <Inside>
          <Top>
            {logo}
            <Closer type="button" aria-label="Close menu" autoFocus onClick={close}>
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true">
                <path d="M6 6 L18 18 M18 6 L6 18" />
              </svg>
            </Closer>
          </Top>
          {children}
          <Stand data-keep-still="">
            {settled ? <Robot mood="wave" greets width={230} /> : <Art name="wave" alt="" width={230} />}
          </Stand>
          <Foot>{foot}</Foot>
        </Inside>
      </Panel>
    </>
  );
}

const Rows = styled.nav<{ $tight?: boolean }>`
  padding: 0 12px;

  ${sideways} { display: grid; grid-template-columns: 1fr 1fr; }

  a {
    display: flex;
    align-items: center;
    gap: 16px;
    min-height: ${({ $tight }) => ($tight ? 50 : 60)}px;
    padding: 4px 16px;
    border-radius: 30px;
    font-size: ${({ $tight }) => rem($tight ? 22 : 26)};
    font-weight: 500;
    line-height: 1.15;
    letter-spacing: -0.02em;
    ${arrives}
  }
  a:active { background: ${layer.fill}; }
  a[aria-current] { color: ${color.moneySoft}; font-weight: 800; font-style: italic; }
  && img { flex: none; width: ${({ $tight }) => ($tight ? 36 : 44)}px !important; height: ${({ $tight }) => ($tight ? 36 : 44)}px !important; object-fit: contain; }
`;

/** Pages with a small 3D picture each. `tight` fits a longer list. */
export function DrawerLinks({ links, current, tight }: { links: readonly { name: string; href: string; art: ArtName }[]; current: (href: string) => 'page' | undefined; tight?: boolean }) {
  return (
    <Rows aria-label="Pages" $tight={tight}>
      {links.map((l, i) => (
        <Link key={l.href} href={l.href} aria-current={current(l.href)} style={{ '--at': i } as CSSProperties}>
          <Art name={l.art} alt="" width={44} />
          {l.name}
        </Link>
      ))}
    </Rows>
  );
}
