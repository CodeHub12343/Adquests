'use client';

import { useEffect, useRef, type ReactNode } from 'react';
import styled, { css } from 'styled-components';
import { color, column, motion } from '@/theme';
import { Art, type ArtName } from './Art';

const edge = 'inset 0 0 0 1.5px rgba(255, 255, 255, 0.31)';

const Panel = styled.dialog<{ $art: boolean }>`
  width: calc(100% - 24px);
  max-width: ${column - 24}px;
  max-height: calc(100dvh - 28px);
  margin: auto auto calc(14px + env(safe-area-inset-bottom));
  padding: 0;
  overflow: auto;
  border: 0;
  border-radius: 30px;
  color: ${color.white};
  ${({ $art }) =>
    $art
      ? css`
          padding-top: 64px;
          background: none;
        `
      : css`
          background: ${color.sheet};
          box-shadow: ${edge};
        `}

  &[open] { animation: ${motion.sheetUp} 0.35s ease-out; }
  &::backdrop { background: ${({ $art }) => ($art ? 'rgba(0, 0, 0, 0.66)' : 'rgba(0, 0, 0, 0.17)')}; }
`;

const Inside = styled.div`
  padding: 20px 18px 18px;
`;

const Card = styled.div<{ $warning: boolean }>`
  position: relative;
  padding: 86px 22px 18px;
  border-radius: 32px;
  background: ${({ $warning }) => ($warning ? color.brick : color.raised)};
  box-shadow: ${edge};

  :root[data-contrast] & { background: #000; box-shadow: inset 0 0 0 1.5px #fff; }
`;

const Above = styled(Art)`
  position: absolute;
  left: 50%;
  top: -64px;
  object-fit: contain;
  transform: translateX(-50%);
`;

type Props = {
  open: boolean;
  onClose: () => void;
  label: string;
  /** A picture that sits half out of the top edge. */
  art?: ArtName;
  /** Amber, for something that needs a careful look. */
  tone?: 'warning';
  children: ReactNode;
};

/** A panel that slides up from the bottom. Escape or a tap outside closes it. */
export function Sheet({ open, onClose, label, art, tone, children }: Props) {
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  return (
    <Panel ref={ref} $art={art !== undefined} aria-label={label} onClose={onClose} onClick={(e) => e.target === e.currentTarget && onClose()}>
      {open &&
        (art ? (
          <Card $warning={tone === 'warning'}>
            <Above name={art} alt="" width={200} style={{ height: 136 }} />
            {children}
          </Card>
        ) : (
          <Inside>{children}</Inside>
        ))}
    </Panel>
  );
}
