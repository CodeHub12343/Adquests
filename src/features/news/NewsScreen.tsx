'use client';

import { useEffect, useState } from 'react';
import styled from 'styled-components';
import { Art } from '@/components/Art';
import { ButtonLink } from '@/components/Button';
import { Frame } from '@/components/Frame';
import { Title } from '@/components/Title';
import { accountPaths } from '@/features/profile/paths';
import { Robot } from '@/features/robot/Robot';
import { color, column, fit, motion, rem } from '@/theme';
import { headline } from './news';
import { NewsCard } from './NewsCard';
import { bringBack, clearNews, markSeen, seenSoFar, useNews } from './useNews';

const Bell = styled(Art)`
  position: absolute;
  right: 8px;
  top: ${fit(-14, 8)};
  pointer-events: none;
  transform-origin: 50% 10%;
  animation: ${motion.ring} 4s ease-in-out infinite;
`;

const Heading = styled(Title)`
  min-height: ${fit(86, 110)};
  margin: ${fit(4, 12)} 2px 0;

  b { display: block; }
`;

const Group = styled.section`
  margin: 0 -10px;

  h2 { padding: 12px 12px 6px; color: ${color.textDim}; font-size: ${rem(15)}; font-weight: 600; }
`;

const Empty = styled.div`
  padding: ${fit(10, 60)} 8px 20px;
  font-size: ${rem(21)};
  font-weight: 600;
  line-height: 1.35;
  text-align: center;
  text-wrap: balance;

  img { margin: 0 auto 14px; }
`;

const Undo = styled.div`
  position: fixed;
  left: 50%;
  bottom: calc(26px + env(safe-area-inset-bottom));
  z-index: 30;
  display: flex;
  align-items: center;
  justify-content: space-between;
  width: calc(100% - 44px);
  max-width: ${column - 44}px;
  height: 56px;
  padding: 0 8px 0 22px;
  border-radius: 28px;
  background: ${color.white};
  color: ${color.ink};
  font-size: ${rem(16)};
  font-weight: 600;
  transform: translateX(-50%);

  button { height: 44px; padding: 0 20px; border-radius: 22px; background: ${color.ink}; color: ${color.white}; font-weight: 700; }
`;

const undoFor = 5000;

export function NewsScreen() {
  const { items } = useNews();
  /** What they'd already seen when they arrived. Everything else stays under "New" for this visit. */
  const [seen] = useState(seenSoFar);
  const [cleared, setCleared] = useState<string | null>(null);

  useEffect(() => markSeen(items.map((n) => n.id)), [items]);

  useEffect(() => {
    if (!cleared) return;
    const timer = setTimeout(() => setCleared(null), undoFor);
    return () => clearTimeout(timer);
  }, [cleared]);

  const groups = [
    { name: 'New', fresh: true, items: items.filter((n) => !seen.includes(n.id)) },
    { name: 'Earlier', fresh: false, items: items.filter((n) => seen.includes(n.id)) },
  ];
  const [first, second] = headline(groups[0]!.items.length);

  return (
    <Frame
      back="/app/dashboard"
      backLabel="Back to Orbit"
      top={<Bell name="bell" alt="" width={148} preload />}
      bottom={34}
    >
      <Heading $size={38} aria-live="polite">
        {first} <b>{second}</b>
      </Heading>
      {groups.map(
        (g) =>
          g.items.length > 0 && (
            <Group key={g.name}>
              <h2>{g.name}</h2>
              <ul>
                {g.items.map((n) => (
                  <NewsCard
                    key={n.id}
                    item={n}
                    fresh={g.fresh}
                    onClear={() => {
                      clearNews(n.id);
                      setCleared(n.id);
                    }}
                  />
                ))}
              </ul>
            </Group>
          ),
      )}
      {!items.length && (
        <Empty>
          <Robot mood="happy" width={170} />
          <p>I’ll shout when there’s an ad worth your time.</p>
        </Empty>
      )}
      <ButtonLink href={`${accountPaths.hearAbout}?from=news`} $tone="glass" $height={50} $size={16} style={{ marginTop: 14 }}>
        Choose what I hear about
      </ButtonLink>
      <div style={{ flex: 'none', height: cleared ? 76 : 0 }} />
      <div role="status">
        {cleared && (
          <Undo>
            Cleared
            <button
              type="button"
              onClick={() => {
                bringBack(cleared);
                setCleared(null);
              }}
            >
              Undo
            </button>
          </Undo>
        )}
      </div>
    </Frame>
  );
}
