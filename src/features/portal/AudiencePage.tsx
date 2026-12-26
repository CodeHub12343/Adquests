'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import styled from 'styled-components';
import { anyone, sameGroup, shareOf, sizeOf } from '@/features/business/audience';
import type { Audience } from '@/features/business/types';
import { newDraft, saveGroup, useBusiness } from '@/features/business/useBusiness';
import { PlanetBehind } from '@/features/site/parts';
import { narrow, type, wide } from '@/features/site/size';
import { color, rem } from '@/theme';
import { Picks } from './builder/parts';
import { GroupPicker } from './builder/steps';
import { builderPage } from './links';
import { Act, Figure, Head, Panel, Soft, Title, Wrap } from './parts';

const Columns = styled.div`
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: ${wide(24, 4, 64)};
  align-items: center;
  margin-top: 20px;

  ${narrow} { grid-template-columns: minmax(0, 1fr); }
`;

const Crowd = styled.div`
  position: relative;
  width: 100%;
  max-width: 560px;
  margin: 0 auto;
  aspect-ratio: 1;

  ${narrow} { order: -1; }
  > img { opacity: 0.85; }
  > svg { position: absolute; inset: 0; }
  circle { transition: fill 0.4s, opacity 0.4s; }
  > div {
    position: absolute;
    inset: 50% 0 auto;
    transform: translateY(-50%);
    font-weight: 700;
    text-align: center;
  }
`;

const count = 220;
/** Spread evenly in a spiral. `turn` decides which light up first, so growing a group never puts lights out. */
const people = Array.from({ length: count }, (_, i) => {
  const far = Math.sqrt((i + 0.5) / count) * 92;
  const angle = i * 2.39996;
  return { x: (far * Math.cos(angle)).toFixed(1), y: (far * Math.sin(angle)).toFixed(1), turn: Math.abs(Math.sin(i * 91.7 + 3) * 4375.85) % 1 };
});

const starters: { name: string; group: Audience }[] = [
  { name: 'Runners', group: { ...anyone, to: 54, likes: ['Running', 'Outdoors'] } },
  { name: 'Students', group: { ...anyone, to: 24, likes: ['Fashion', 'Gaming'] } },
  { name: 'Everyone', group: anyone },
];

const tip = (size: number) => {
  if (size < 2000) return 'That’s a small group. It could take weeks to fill a campaign.';
  return size > 30_000 ? 'That’s nearly everyone. Good for a first test.' : 'That’s a healthy group. Most campaigns this size fill in a few days.';
};

export function AudiencePage() {
  const b = useBusiness();
  const router = useRouter();
  const [group, setGroup] = useState(starters[0]!.group);
  const saved = [...starters, ...(b.group ? [{ name: 'My group', group: b.group }] : [])];
  const size = sizeOf(group);
  const share = shareOf(group);
  const kept = b.group !== null && sameGroup(group, b.group);

  return (
    <>
      <Head>
        <Title>
          Who’s <b>out there</b>
        </Title>
        <Picks aria-label="Saved groups">
          {saved.map((s) => (
            <button key={s.name} type="button" aria-pressed={sameGroup(s.group, group)} onClick={() => setGroup(s.group)}>
              {s.name}
            </button>
          ))}
        </Picks>
      </Head>
      <Columns>
        <div>
          <GroupPicker group={group} onChange={setGroup} full />
        </div>
        <Crowd>
          <PlanetBehind height="100%" />
          <svg viewBox="-100 -100 200 200" aria-hidden="true">
            {people.map((p, i) => {
              const lit = p.turn < share;
              return <circle key={i} cx={p.x} cy={p.y} r={lit ? 2.5 : 1.3} fill={lit ? color.money : color.textSoft} opacity={lit ? 1 : 0.5} />;
            })}
          </svg>
          <div aria-live="polite">
            about
            <Figure $size={type(60, 7.4, 104)} style={{ fontWeight: 300 }}>
              {size.toLocaleString('en-US')}
            </Figure>
            people
          </div>
        </Crowd>
      </Columns>
      <Panel style={{ marginTop: 44 }}>
        <Head>
          <div style={{ flex: '1 1 340px' }}>
            <p aria-live="polite" style={{ fontSize: rem(22), fontWeight: 600, lineHeight: 1.3 }}>
              {tip(size)}
            </p>
            <Soft style={{ marginTop: 6 }}>A guess from who’s using the app now. You can’t pick people by health, religion, politics or race.</Soft>
          </div>
          <Wrap>
            <Act onClick={() => saveGroup(group)} style={kept ? { color: color.moneySoft } : undefined}>
              {kept ? 'Saved' : 'Save it'}
            </Act>
            <Act $tone="primary" onClick={() => {
              const id = newDraft({ audience: group });
              if (id) router.push(builderPage(id, 3));
            }}>
              Use this group
            </Act>
          </Wrap>
        </Head>
      </Panel>
    </>
  );
}
