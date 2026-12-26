'use client';

import Link from 'next/link';
import styled from 'styled-components';
import { Art } from '@/components/Art';
import { color, layer, rem } from '@/theme';
import type { News } from './news';
import { useSwipe } from './useSwipe';

const Place = styled.li`
  position: relative;
  margin-bottom: 6px;
  cursor: pointer;
  touch-action: pan-y;
  user-select: none;
`;

const Card = styled(Link)<{ $fresh: boolean }>`
  display: flex;
  align-items: center;
  gap: 10px;
  min-height: 90px;
  padding: 8px 40px 8px 10px;
  border-radius: 28px;
  background: ${({ $fresh }) => ($fresh ? color.raised : 'rgba(255, 255, 255, 0.08)')};
  box-shadow: ${({ $fresh }) => ($fresh ? 'inset 0 0 0 1.5px rgba(255, 255, 255, 0.28)' : 'none')};
  color: ${color.textSoft};
  font-size: ${rem(15)};
  line-height: 1.3;
  transition: filter 0.2s;

  &:hover { filter: brightness(1.12); }
  :root[data-contrast] & { background: #000; box-shadow: inset 0 0 0 ${({ $fresh }) => ($fresh ? 3 : 1.5)}px ${layer.line}; }

  img { flex: none; object-fit: contain; }
  b { display: block; margin-bottom: 3px; color: ${color.white}; font-size: ${rem(18)}; line-height: 1.2; }
`;

const Clear = styled.button`
  position: absolute;
  right: 2px;
  top: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 44px;
  height: 44px;
  border-radius: 50%;
  color: ${color.textDim};
`;

type Props = { item: News; fresh: boolean; onClear: () => void };

/** One notification. Swipe it either way, or use its button, to clear it. */
export function NewsCard({ item, fresh, onClear }: Props) {
  const { pull, handlers } = useSwipe(onClear);
  return (
    <Place
      {...handlers}
      style={{
        transform: pull ? `translateX(${pull}px)` : undefined,
        opacity: pull ? Math.max(0.2, 1 - Math.abs(pull) / 300) : undefined,
        transition: pull ? 'none' : 'transform 0.25s ease-out, opacity 0.25s',
      }}
    >
      <Card href={item.to} $fresh={fresh} draggable={false}>
        <Art name={item.art} alt="" width={68} loading="eager" style={{ height: 68 }} />
        <span>
          <b>{item.title}</b>
          {item.text}
        </span>
      </Card>
      <Clear type="button" aria-label={`Clear ${item.title}`} onClick={onClear}>
        <svg width="16" height="16" viewBox="0 0 14 14" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
          <path d="M3 3 L11 11 M11 3 L3 11" />
        </svg>
      </Clear>
    </Place>
  );
}
